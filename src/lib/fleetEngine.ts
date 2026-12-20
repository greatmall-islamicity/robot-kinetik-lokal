import type {
  DisruptionPrediction,
  MitigationActionType,
  RobotUnit,
  SpatialZone,
  TelemetryPoint,
  ZoneId,
} from "../types/fleet";

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getZoneForCoords(x: number, y: number, zones: SpatialZone[]): ZoneId {
  const found = zones.find(
    (z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h,
  );
  return found ? found.id : "Z-B";
}

function pickNextTarget(zones: SpatialZone[], currentZone: ZoneId) {
  const nonCharging = zones.filter((z) => z.kind !== "charging");
  const candidates = nonCharging.filter((z) => z.id !== currentZone);
  const next = candidates[Math.floor(Math.random() * candidates.length)] || nonCharging[0];
  return {
    x: Number((next.x + 5 + Math.random() * Math.max(4, next.w - 10)).toFixed(1)),
    y: Number((next.y + 6 + Math.random() * Math.max(4, next.h - 12)).toFixed(1)),
  };
}

export function stepRobotsSimulation(
  robots: RobotUnit[],
  zones: SpatialZone[],
  speedMultiplier: number,
): { robots: RobotUnit[]; zones: SpatialZone[] } {
  const zoneCounts: Record<ZoneId, number> = {
    "Z-A": 0,
    "Z-B": 0,
    "Z-C": 0,
    "Z-D": 0,
    "Z-CHG": 0,
  };

  const nextRobots = robots.map((robot) => {
    let {
      x,
      y,
      targetX,
      targetY,
      headingDeg,
      battery,
      motorTempC,
      lidarConfidence,
      speedMs,
      status,
      taskProgress,
      cyclesCompleted,
      latencyMs,
      riskScore,
      anomalyTag,
    } = robot;

    if (status === "mengisi") {
      battery = clamp(Number((battery + 0.9 * speedMultiplier).toFixed(1)), 0, 100);
      motorTempC = clamp(Number((motorTempC - 0.35 * speedMultiplier).toFixed(1)), 28, 88);
      speedMs = 0;
      taskProgress = Math.min(100, Math.round(battery));
      if (battery >= 95) {
        status = "aktif";
        const nextT = pickNextTarget(zones, "Z-CHG");
        targetX = nextT.x;
        targetY = nextT.y;
        anomalyTag = null;
        taskProgress = 12;
      }
    } else if (status === "siaga") {
      speedMs = 0;
      motorTempC = clamp(Number((motorTempC - 0.1 * speedMultiplier).toFixed(1)), 28, 80);
    } else {
      const dx = targetX - x;
      const dy = targetY - y;
      const dist = Math.hypot(dx, dy);

      const moveFactor =
        status === "terkendala"
          ? 0.35
          : status === "waspada"
            ? 0.72
            : 1.05;
      const stepDist = (robot.scale === "kecil" ? 1.55 : 1.05) * moveFactor * speedMultiplier;

      if (dist < 2.2) {
        const nextT = pickNextTarget(zones, robot.zoneId);
        targetX = nextT.x;
        targetY = nextT.y;
        cyclesCompleted += 1;
        taskProgress = 10;
      } else {
        x = clamp(Number((x + (dx / dist) * Math.min(stepDist, dist)).toFixed(2)), 6, 94);
        y = clamp(Number((y + (dy / dist) * Math.min(stepDist, dist)).toFixed(2)), 10, 88);
        headingDeg = Math.round(((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360);
        taskProgress = clamp(Math.round(taskProgress + 1.8 * speedMultiplier), 0, 100);
      }

      speedMs = Number(
        clamp(
          (robot.scale === "kecil" ? 2.4 : 1.7) * moveFactor +
            (Math.random() - 0.5) * 0.25,
          0.3,
          3.4,
        ).toFixed(1),
      );

      const loadRatio = robot.payloadKg / Math.max(1, robot.maxPayloadKg);
      battery = clamp(
        Number((battery - (0.09 + loadRatio * 0.08) * speedMultiplier).toFixed(1)),
        8,
        100,
      );

      const tempDrift =
        status === "terkendala"
          ? 0.32
          : loadRatio > 0.85
            ? 0.14
            : (Math.random() - 0.48) * 0.35;
      motorTempC = clamp(Number((motorTempC + tempDrift * speedMultiplier).toFixed(1)), 30, 86);

      lidarConfidence = clamp(
        Math.round(
          lidarConfidence +
            (status === "terkendala" ? -0.25 : 0.08) +
            (Math.random() - 0.5) * 1.1,
        ),
        64,
        100,
      );

      latencyMs = clamp(
        Math.round(latencyMs + (Math.random() - 0.5) * 4),
        10,
        78,
      );

      if (battery <= 18 && status !== "terkendala") {
        status = "mengisi";
        targetX = 14 + Math.random() * 18;
        targetY = 64 + Math.random() * 16;
        anomalyTag = null;
      }
    }

    const zoneId = getZoneForCoords(x, y, zones);
    zoneCounts[zoneId] += 1;

    // Risk score calculation combining thermal, battery, LiDAR, and latency
    const thermalRisk = Math.max(0, (motorTempC - 48) * 2.2);
    const batteryRisk = battery < 35 ? (35 - battery) * 1.4 : 0;
    const lidarRisk = lidarConfidence < 90 ? (90 - lidarConfidence) * 2.0 : 0;
    const latencyRisk = latencyMs > 30 ? (latencyMs - 30) * 0.7 : 0;
    riskScore = clamp(
      Math.round(thermalRisk + batteryRisk + lidarRisk + latencyRisk + (zoneId === "Z-B" ? 9 : 0)),
      4,
      98,
    );

    if (status !== "mengisi" && status !== "siaga") {
      if (riskScore >= 72) {
        status = "terkendala";
        if (!anomalyTag) {
          anomalyTag =
            motorTempC >= 64
              ? "Suhu motor di atas ambang"
              : lidarConfidence < 80
                ? "Degradasi sensor LiDAR"
                : "Kemacetan koridor utama";
        }
      } else if (riskScore >= 46) {
        status = "waspada";
        if (!anomalyTag) {
          anomalyTag =
            battery < 35
              ? "Baterai rendah saat beban puncak"
              : motorTempC >= 56
                ? "Tren panas motor meningkat"
                : "Kepadatan rute meningkat";
        }
      } else {
        status = "aktif";
        anomalyTag = null;
      }
    }

    const tempHistory = [...robot.tempHistory.slice(-6), Math.round(motorTempC)];
    const batteryHistory = [...robot.batteryHistory.slice(-6), Math.round(battery)];

    return {
      ...robot,
      x,
      y,
      targetX,
      targetY,
      headingDeg,
      zoneId,
      battery,
      motorTempC,
      lidarConfidence,
      speedMs,
      latencyMs,
      status,
      taskProgress,
      cyclesCompleted,
      riskScore,
      anomalyTag,
      tempHistory,
      batteryHistory,
    };
  });

  const nextZones = zones.map((z) => {
    const rawCong =
      z.kind === "corridor"
        ? 26 + zoneCounts[z.id] * 14
        : z.kind === "charging"
          ? 12 + zoneCounts[z.id] * 11
          : 16 + zoneCounts[z.id] * 13;
    return {
      ...z,
      congestionLevel: clamp(Math.round(rawCong), 10, 96),
    };
  });

  return { robots: nextRobots, zones: nextZones };
}

export function buildNextTelemetryPoint(
  robots: RobotUnit[],
  zones: SpatialZone[],
): TelemetryPoint {
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes(),
  ).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;

  const avgBattery = Math.round(
    robots.reduce((acc, r) => acc + r.battery, 0) / Math.max(1, robots.length),
  );
  const avgTemp = Number(
    (
      robots.reduce((acc, r) => acc + r.motorTempC, 0) /
      Math.max(1, robots.length)
    ).toFixed(1),
  );
  const riskIndex = Math.round(
    robots.reduce((acc, r) => acc + r.riskScore, 0) / Math.max(1, robots.length),
  );

  const largeScaleActive = robots.filter(
    (r) => r.scale === "besar" && (r.status === "aktif" || r.status === "waspada"),
  ).length;
  const smallScaleActive = robots.filter(
    (r) => r.scale === "kecil" && (r.status === "aktif" || r.status === "waspada"),
  ).length;

  const avgCong =
    zones.reduce((acc, z) => acc + z.congestionLevel, 0) / Math.max(1, zones.length);
  const throughput = Math.round(
    118 + (largeScaleActive * 6.5 + smallScaleActive * 5.2) - avgCong * 0.25,
  );

  return {
    time,
    throughput,
    forecast: throughput + 7,
    upperBand: throughput + 19,
    lowerBand: throughput - 12,
    avgBattery,
    avgTemp,
    riskIndex,
    largeScaleActive,
    smallScaleActive,
  };
}

export function deriveAutonomousDetections(
  robots: RobotUnit[],
  zones: SpatialZone[],
): DisruptionPrediction[] {
  const detections: DisruptionPrediction[] = [];

  const overheated = robots.filter((r) => r.motorTempC >= 58);
  if (overheated.length > 0) {
    detections.push({
      id: "det-thermal-1",
      title: `Potensi throttling termal pada ${overheated.length} unit`,
      severity: overheated.some((r) => r.motorTempC >= 68) ? "kritis" : "tinggi",
      probability: Math.min(94, 62 + overheated.length * 11),
      etaMinutes: overheated.some((r) => r.motorTempC >= 68) ? 14 : 28,
      category: "Termal & Baterai",
      affectedHub: overheated[0].hubName,
      affectedZone: overheated[0].zoneId,
      targetUnitIds: overheated.map((r) => r.id),
      rootCause: `Suhu motor mencapai ${Math.round(Math.max(...overheated.map((r) => r.motorTempC)))}°C akibat beban muatan di atas 85% tanpa jeda pendinginan.`,
      autonomousAction:
        "Alihkan unit ke teluk pendinginan & pengisian daya sementara, lalu delegasikan muatan ke unit siaga terdekat.",
      actionType: "cool_and_charge",
      expectedImpact: "Mencegah berhenti mendadak hingga 42 menit downtime.",
      source: "detektor",
    });
  }

  const congestedZone = zones.find((z) => z.congestionLevel >= 58);
  if (congestedZone) {
    const inZone = robots.filter((r) => r.zoneId === congestedZone.id);
    detections.push({
      id: "det-congestion-1",
      title: `Kepadatan lalu lintas ${congestedZone.shortLabel}`,
      severity: congestedZone.congestionLevel >= 76 ? "kritis" : "tinggi",
      probability: Math.min(92, congestedZone.congestionLevel + 10),
      etaMinutes: 18,
      category: "Kemacetan Rute",
      affectedHub: inZone[0]?.hubName || "Mega Gudang Cikarang",
      affectedZone: congestedZone.id,
      targetUnitIds: inZone.map((r) => r.id),
      rootCause: `Indeks kepadatan zona naik ke ${congestedZone.congestionLevel}% dengan perpotongan jalur unit skala besar dan skala kecil.`,
      autonomousAction:
        "Aktifkan pengalihan rute dinamis melalui koridor sekunder dan atur jeda keberangkatan otomatis.",
      actionType: "reroute_congestion",
      expectedImpact: "Menurunkan kepadatan zona sekitar 24–32% dalam 10 menit.",
      source: "detektor",
    });
  }

  const lowLidar = robots.filter((r) => r.lidarConfidence < 88);
  if (lowLidar.length > 0) {
    detections.push({
      id: "det-lidar-1",
      title: `Degradasi presisi sensor LiDAR (${lowLidar.length} unit)`,
      severity: lowLidar.some((r) => r.lidarConfidence < 76) ? "tinggi" : "sedang",
      probability: 71,
      etaMinutes: 35,
      category: "Navigasi & Sensor",
      affectedHub: lowLidar[0].hubName,
      affectedZone: lowLidar[0].zoneId,
      targetUnitIds: lowLidar.map((r) => r.id),
      rootCause: `Akurasi pemindaian turun hingga ${Math.min(...lowLidar.map((r) => r.lidarConfidence))}% yang berisiko memicu pengereman darurat.`,
      autonomousAction:
        "Jalankan kalibrasi ulang optik jarak jauh dan beralih sementara ke fusi kamera-IMU berkecepatan aman.",
      actionType: "calibrate_lidar",
      expectedImpact: "Memulihkan kepercayaan navigasi ke atas 95%.",
      source: "detektor",
    });
  }

  const lowBatteryActive = robots.filter(
    (r) => r.battery < 34 && r.status !== "mengisi",
  );
  if (lowBatteryActive.length > 0) {
    detections.push({
      id: "det-battery-1",
      title: `Risiko kehabisan daya sebelum tugas selesai`,
      severity: "sedang",
      probability: 64,
      etaMinutes: 22,
      category: "Manajemen Daya",
      affectedHub: lowBatteryActive[0].hubName,
      affectedZone: lowBatteryActive[0].zoneId,
      targetUnitIds: lowBatteryActive.map((r) => r.id),
      rootCause: `${lowBatteryActive.length} unit beroperasi di bawah 34% SOC dengan beban angkut aktif.`,
      autonomousAction:
        "Seimbangkan ulang antrean tugas terakhir dan jadwalkan pengisian cepat terhuyung.",
      actionType: "rebalance_tasks",
      expectedImpact: "Menjaga ketepatan waktu SLA pengiriman tetap di atas 98%.",
      source: "detektor",
    });
  }

  return detections;
}

export function applyMitigationToFleet(
  robots: RobotUnit[],
  zones: SpatialZone[],
  actionType: MitigationActionType,
  targetUnitIds: string[],
): { robots: RobotUnit[]; zones: SpatialZone[]; summary: string } {
  const targetSet = new Set(targetUnitIds);

  if (actionType === "cool_and_charge") {
    const nextRobots = robots.map((r) => {
      if (targetSet.size > 0 ? !targetSet.has(r.id) : r.motorTempC < 58) return r;
      return {
        ...r,
        status: "mengisi" as const,
        targetX: 16 + Math.random() * 16,
        targetY: 64 + Math.random() * 16,
        speedMs: 0,
        motorTempC: Math.max(38, Number((r.motorTempC - 14).toFixed(1))),
        riskScore: Math.max(12, r.riskScore - 42),
        anomalyTag: null,
        activeTask: "Pendinginan & pengisian cepat otomatis",
      };
    });
    return {
      robots: nextRobots,
      zones,
      summary: "Unit terdampak dialihkan ke teluk pendinginan dan pengisian cepat.",
    };
  }

  if (actionType === "reroute_congestion") {
    const nextRobots = robots.map((r) => {
      if (targetSet.size > 0 && !targetSet.has(r.id)) return r;
      const altZone: ZoneId = r.scale === "kecil" ? "Z-D" : "Z-A";
      const target =
        altZone === "Z-D"
          ? { x: 74 + Math.random() * 18, y: 60 + Math.random() * 20 }
          : { x: 10 + Math.random() * 20, y: 14 + Math.random() * 24 };
      return {
        ...r,
        targetX: Number(target.x.toFixed(1)),
        targetY: Number(target.y.toFixed(1)),
        x: r.zoneId === "Z-B" ? Number((r.x + (r.scale === "kecil" ? 18 : -16)).toFixed(1)) : r.x,
        riskScore: Math.max(14, r.riskScore - 28),
        status: r.status === "terkendala" ? ("waspada" as const) : ("aktif" as const),
        anomalyTag: null,
      };
    });
    const nextZones = zones.map((z) =>
      z.id === "Z-B"
        ? { ...z, congestionLevel: Math.max(22, z.congestionLevel - 32) }
        : z,
    );
    return {
      robots: nextRobots,
      zones: nextZones,
      summary: "Rute armada dialihkan dari koridor padat menuju jalur alternatif.",
    };
  }

  if (actionType === "calibrate_lidar") {
    const nextRobots = robots.map((r) => {
      if (targetSet.size > 0 ? !targetSet.has(r.id) : r.lidarConfidence >= 90) return r;
      return {
        ...r,
        lidarConfidence: Math.min(99, r.lidarConfidence + 20),
        latencyMs: Math.max(12, r.latencyMs - 14),
        riskScore: Math.max(12, r.riskScore - 34),
        status: "aktif" as const,
        anomalyTag: null,
      };
    });
    return {
      robots: nextRobots,
      zones,
      summary: "Kalibrasi jarak jauh LiDAR selesai dan fusi sensor dipulihkan.",
    };
  }

  if (actionType === "rebalance_tasks" || actionType === "slow_zone") {
    const nextRobots = robots.map((r) => {
      if (targetSet.size > 0 && !targetSet.has(r.id)) return r;
      const shouldCharge = r.battery < 32;
      return {
        ...r,
        status: shouldCharge ? ("mengisi" as const) : ("aktif" as const),
        payloadKg: Math.round(r.payloadKg * 0.8),
        riskScore: Math.max(10, r.riskScore - 25),
        speedMs: shouldCharge ? 0 : Number((r.speedMs * 0.9).toFixed(1)),
        anomalyTag: null,
      };
    });
    return {
      robots: nextRobots,
      zones,
      summary: "Beban tugas diseimbangkan ulang dan unit baterai rendah dijadwalkan mengisi daya.",
    };
  }

  return {
    robots,
    zones,
    summary: "Mitigasi otonom berhasil diterapkan.",
  };
}

export function getStatusLabel(status: RobotUnit["status"]): string {
  switch (status) {
    case "aktif":
      return "Aktif";
    case "mengisi":
      return "Mengisi Daya";
    case "waspada":
      return "Waspada";
    case "terkendala":
      return "Terkendala";
    case "siaga":
      return "Siaga";
  }
}

export function getStatusTextColor(status: RobotUnit["status"]): string {
  switch (status) {
    case "aktif":
      return "text-emerald-700 dark:text-emerald-400";
    case "mengisi":
      return "text-blue-700 dark:text-blue-400";
    case "waspada":
      return "text-amber-700 dark:text-amber-400";
    case "terkendala":
      return "text-red-700 dark:text-red-400";
    case "siaga":
      return "text-slate-600 dark:text-slate-400";
  }
}

export function getSeverityTextColor(severity: DisruptionPrediction["severity"]): string {
  switch (severity) {
    case "kritis":
      return "text-red-700 dark:text-red-400";
    case "tinggi":
      return "text-amber-700 dark:text-amber-400";
    case "sedang":
      return "text-blue-700 dark:text-blue-400";
  }
}
