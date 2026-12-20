import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Loader2,
  Menu,
  Pause,
  Play,
  Sparkles,
} from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AnalyticsView } from "./components/AnalyticsView";
import { AudioAlertModal } from "./components/AudioAlertModal";
import { FleetTableView } from "./components/FleetTableView";
import { LocalRobotsView } from "./components/LocalRobotsView";
import { OperationsView } from "./components/OperationsView";
import { PredictionsView } from "./components/PredictionsView";
import { RobotInspectorDrawer } from "./components/RobotInspectorDrawer";
import { SdgsView } from "./components/SdgsView";
import { Sidebar } from "./components/Sidebar";
import { SpatialFleetMap } from "./components/SpatialFleetMap";
import { VirtualAssistantRobot } from "./components/VirtualAssistantRobot";
import {
  DEFAULT_AUDIO_SETTINGS,
  playAlertSound,
  unlockAudioContext,
} from "./lib/audioAlerts";
import {
  INITIAL_HUBS,
  INITIAL_MISSIONS,
  INITIAL_ROBOTS,
  SPATIAL_ZONES,
  generateInitialTelemetryHistory,
  getImageForRobotType,
  type LocalRobotConcept,
} from "./lib/fleetData";
import {
  applyMitigationToFleet,
  buildNextTelemetryPoint,
  deriveAutonomousDetections,
  getSeverityTextColor,
  stepRobotsSimulation,
} from "./lib/fleetEngine";
import type {
  AiAnalysisResponse,
  AssistantAction,
  AssistantMessage,
  AssistantMood,
  AudioAlertSettings,
  AuditLogEntry,
  ChatMessage,
  DisruptionPrediction,
  FleetScale,
  MissionItem,
  NavView,
  RobotStatus,
  RobotType,
  RobotUnit,
  SpatialZone,
  TelemetryPoint,
} from "./types/fleet";

const STORAGE_KEY_ROBOTS = "kinetika_robots_v1";
const STORAGE_KEY_MISSIONS = "kinetika_missions_v1";
const STORAGE_KEY_LOGS = "kinetika_audit_logs_v1";
const STORAGE_KEY_THEME = "kinetika_theme_v1";
const STORAGE_KEY_ASSISTANT = "kinetika_assistant_chat_v1";
const STORAGE_KEY_AUDIO = "kinetika_audio_alerts_v1";

const VIEW_TITLES: Record<NavView, string> = {
  overview: "Ringkasan Armada",
  fleet: "Manajemen Unit",
  analytics: "Analitik Prediktif",
  predictions: "Prediksi Gangguan",
  operations: "Penugasan & Hub",
  blueprints: "Konsep Robot Lokal",
  sdgs: "Dampak SDGs",
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_THEME) === "dark";
    } catch {
      return false;
    }
  });
  const [activeView, setActiveView] = useState<NavView>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [robots, setRobots] = useState<RobotUnit[]>(() =>
    loadJson<RobotUnit[]>(STORAGE_KEY_ROBOTS, INITIAL_ROBOTS),
  );
  const [zones, setZones] = useState<SpatialZone[]>(SPATIAL_ZONES);
  const [missions, setMissions] = useState<MissionItem[]>(() =>
    loadJson<MissionItem[]>(STORAGE_KEY_MISSIONS, INITIAL_MISSIONS),
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    loadJson<AuditLogEntry[]>(STORAGE_KEY_LOGS, []),
  );
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetryPoint[]>(() =>
    generateInitialTelemetryHistory(),
  );

  const [scaleFilter, setScaleFilter] = useState<"semua" | FleetScale>("semua");
  const [simPlaying, setSimPlaying] = useState(true);
  const [simSpeed, setSimSpeed] = useState<1 | 2>(1);
  const [selectedRobotId, setSelectedRobotId] = useState<string | null>(null);

  const [aiAnalysis, setAiAnalysis] = useState<AiAnalysisResponse | null>(null);
  const [appliedPredIds, setAppliedPredIds] = useState<string[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>(() =>
    loadJson<AssistantMessage[]>(STORAGE_KEY_ASSISTANT, []),
  );
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);

  const [audioModalOpen, setAudioModalOpen] = useState(false);
  const [audioSettings, setAudioSettings] = useState<AudioAlertSettings>(() => ({
    ...DEFAULT_AUDIO_SETTINGS,
    ...loadJson<Partial<AudioAlertSettings>>(STORAGE_KEY_AUDIO, {}),
  }));
  const audioSettingsRef = useRef(audioSettings);
  audioSettingsRef.current = audioSettings;
  const lastAudioAlertAtRef = useRef<number>(0);
  const prevRobotStateRef = useRef<Map<string, { status: RobotStatus; riskScore: number }>>(
    new Map(robots.map((r) => [r.id, { status: r.status, riskScore: r.riskScore }])),
  );

  const [toastText, setToastText] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastText(null), 3800);
  };

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, darkMode ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_ASSISTANT,
        JSON.stringify(assistantMessages.slice(-24)),
      );
    } catch {
      // ignore
    }
  }, [assistantMessages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_AUDIO, JSON.stringify(audioSettings));
    } catch {
      // Fallback: save settings without large custom audio payload
      try {
        localStorage.setItem(
          STORAGE_KEY_AUDIO,
          JSON.stringify({ ...audioSettings, customAudioDataUrl: null }),
        );
      } catch {
        // ignore
      }
    }
  }, [audioSettings]);

  // Unlock Web Audio API on first user gesture so live alerts can sound automatically
  useEffect(() => {
    const handleGesture = () => {
      unlockAudioContext();
    };
    window.addEventListener("pointerdown", handleGesture, { once: true });
    window.addEventListener("keydown", handleGesture, { once: true });
    return () => {
      window.removeEventListener("pointerdown", handleGesture);
      window.removeEventListener("keydown", handleGesture);
    };
  }, []);

  // Persist user-mutable records to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ROBOTS, JSON.stringify(robots));
    } catch {
      // ignore
    }
  }, [robots]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_MISSIONS, JSON.stringify(missions));
    } catch {
      // ignore
    }
  }, [missions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(auditLogs));
    } catch {
      // ignore
    }
  }, [auditLogs]);

  // Live telemetry simulation tick
  const zonesRef = useRef(zones);
  zonesRef.current = zones;
  const robotsRef = useRef(robots);
  robotsRef.current = robots;

  useEffect(() => {
    if (!simPlaying) return;
    const interval = window.setInterval(() => {
      const { robots: nextRobots, zones: nextZones } = stepRobotsSimulation(
        robotsRef.current,
        zonesRef.current,
        simSpeed,
      );

      // Edge-triggered audio alert detection for critical anomalies or risk spikes
      const currentAudio = audioSettingsRef.current;
      if (currentAudio.enabled) {
        let triggeredLevel: "waspada" | "kritis" | null = null;
        let triggeredUnit: RobotUnit | null = null;
        let triggerReason = "";

        for (const r of nextRobots) {
          const prev = prevRobotStateRef.current.get(r.id);
          if (!prev) continue;
          const enteredCritical =
            currentAudio.notifyOnCritical &&
            prev.status !== "terkendala" &&
            r.status === "terkendala";
          const crossedThreshold =
            currentAudio.notifyOnRiskSpike &&
            prev.riskScore < currentAudio.riskThreshold &&
            r.riskScore >= currentAudio.riskThreshold;
          const spikedUp =
            currentAudio.notifyOnRiskSpike &&
            r.riskScore - prev.riskScore >= 12 &&
            r.riskScore >= Math.max(45, currentAudio.riskThreshold - 10);

          if (enteredCritical) {
            triggeredLevel = "kritis";
            triggeredUnit = r;
            triggerReason = `status terkendala (${r.anomalyTag || "anomali kritis"})`;
            break;
          }
          if (!triggeredLevel && (crossedThreshold || spikedUp)) {
            triggeredLevel = "waspada";
            triggeredUnit = r;
            triggerReason = `lonjakan risiko ke ${r.riskScore}/100`;
          }
        }

        const nowMs = Date.now();
        if (
          triggeredLevel &&
          triggeredUnit &&
          nowMs - lastAudioAlertAtRef.current >= currentAudio.cooldownSeconds * 1000
        ) {
          lastAudioAlertAtRef.current = nowMs;
          playAlertSound(currentAudio, triggeredLevel);
          showToast(`Peringatan audio: ${triggeredUnit.name} — ${triggerReason}.`);
        }
      }

      prevRobotStateRef.current = new Map(
        nextRobots.map((r) => [r.id, { status: r.status, riskScore: r.riskScore }]),
      );

      setRobots(nextRobots);
      setZones(nextZones);
      setTelemetryHistory((prev) => [
        ...prev.slice(-17),
        buildNextTelemetryPoint(nextRobots, nextZones),
      ]);
      // Gently advance running missions
      setMissions((prev) =>
        prev.map((m) => {
          if (m.status !== "berjalan") return m;
          const nextProg = Math.min(100, m.progress + simSpeed);
          return {
            ...m,
            progress: nextProg,
            etaMinutes: Math.max(0, Math.round((100 - nextProg) * 0.16)),
            status: nextProg >= 100 ? "selesai" : "berjalan",
          };
        }),
      );
    }, 1500);
    return () => window.clearInterval(interval);
  }, [simPlaying, simSpeed]);

  const scopedRobots = useMemo(
    () =>
      scaleFilter === "semua"
        ? robots
        : robots.filter((r) => r.scale === scaleFilter),
    [robots, scaleFilter],
  );

  // Merge AI predictions (when generated) with live deterministic detections
  const mergedPredictions = useMemo<DisruptionPrediction[]>(() => {
    const liveDetections = deriveAutonomousDetections(robots, zones);
    const baseList =
      aiAnalysis && aiAnalysis.predictions.length > 0
        ? [
            ...aiAnalysis.predictions.map((p) => ({
              ...p,
              source: "ai" as const,
            })),
            ...liveDetections.filter(
              (d) =>
                !aiAnalysis.predictions.some((p) => p.actionType === d.actionType),
            ),
          ]
        : liveDetections;

    const severityRank = { kritis: 0, tinggi: 1, sedang: 2 };
    return baseList
      .map((p) => ({ ...p, applied: appliedPredIds.includes(p.id) }))
      .sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
  }, [robots, zones, aiAnalysis, appliedPredIds]);

  const activeAlertCount = mergedPredictions.filter((p) => !p.applied).length;

  // Derived KPI metrics
  const kpis = useMemo(() => {
    const total = scopedRobots.length || 1;
    const operational = scopedRobots.filter(
      (r) => r.status === "aktif" || r.status === "waspada",
    ).length;
    const charging = scopedRobots.filter((r) => r.status === "mengisi").length;
    const loadRatio =
      scopedRobots.reduce(
        (acc, r) => acc + r.payloadKg / Math.max(1, r.maxPayloadKg),
        0,
      ) / total;
    const troubled = scopedRobots.filter((r) => r.status === "terkendala").length;
    const sla = Math.max(92.4, Math.min(99.8, 99.3 - troubled * 1.4 - activeAlertCount * 0.2));
    const avgBattery = Math.round(
      scopedRobots.reduce((acc, r) => acc + r.battery, 0) / total,
    );
    return {
      operational,
      total: scopedRobots.length,
      charging,
      loadPct: Math.round(loadRatio * 100),
      sla: sla.toFixed(1),
      avgBattery,
      troubled,
    };
  }, [scopedRobots, activeAlertCount]);

  function addAuditLog(
    action: string,
    target: string,
    result: string,
    actor: AuditLogEntry["actor"] = "Operator",
  ) {
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
      action,
      target,
      result,
      actor,
    };
    setAuditLogs((prev) => [entry, ...prev].slice(0, 30));
  }

  async function handleRunAiAnalysis() {
    setAiLoading(true);
    setAiError(null);
    const snapshot = {
      timestamp: new Date().toISOString(),
      totalUnits: scopedRobots.length,
      avgBattery: kpis.avgBattery,
      slaRate: Number(kpis.sla),
      activeHotspots: zones
        .filter((z) => z.congestionLevel >= 50)
        .map((z) => ({ zone: z.id, name: z.name, congestion: z.congestionLevel })),
      robots: [...scopedRobots].sort((a, b) => b.riskScore - a.riskScore),
    };

    try {
      const res = await fetch("/api/ai/predict-disruptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          snapshot,
          focusScale:
            scaleFilter === "besar"
              ? "Armada Skala Besar"
              : scaleFilter === "kecil"
                ? "Armada Skala Kecil"
                : "Semua Skala (Besar & Kecil)",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menjalankan analisis prediksi AI.");
      }
      setAiAnalysis(data as AiAnalysisResponse);
      setAppliedPredIds([]);
      addAuditLog(
        "Analisis prediksi AI selesai",
        `${data.predictions?.length ?? 0} skenario`,
        `Risiko keseluruhan: ${data.overallRiskLevel}`,
        "Mesin Prediksi",
      );
      showToast("Analisis prediksi AI berhasil diperbarui.");
      setActiveView("predictions");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Tidak dapat terhubung ke layanan AI.";
      setAiError(message);
      setActiveView("predictions");
    } finally {
      setAiLoading(false);
    }
  }

  function handleApplyMitigation(prediction: DisruptionPrediction) {
    const res = applyMitigationToFleet(
      robots,
      zones,
      prediction.actionType,
      prediction.targetUnitIds,
    );
    setRobots(res.robots);
    setZones(res.zones);
    setAppliedPredIds((prev) =>
      prev.includes(prediction.id) ? prev : [...prev, prediction.id],
    );
    addAuditLog(
      prediction.title,
      prediction.targetUnitIds.join(", ") || prediction.affectedZone,
      res.summary,
      prediction.source === "ai" ? "Mesin Prediksi" : "Operator",
    );
    showToast(res.summary);
  }

  function handleInjectFault(fault: "congestion" | "overheat" | "lidar") {
    setAppliedPredIds([]);
    unlockAudioContext();
    if (fault === "congestion") {
      setZones((prev) =>
        prev.map((z) =>
          z.id === "Z-B" ? { ...z, congestionLevel: 88 } : z,
        ),
      );
      setRobots((prev) =>
        prev.map((r, idx) =>
          idx < 4
            ? {
                ...r,
                x: 50 + idx * 2,
                y: 35 + idx * 7,
                zoneId: "Z-B",
                riskScore: Math.max(r.riskScore, 68),
                status: "waspada",
                anomalyTag: "Kemacetan koridor utama",
              }
            : r,
        ),
      );
      if (audioSettings.notifyOnRiskSpike) {
        lastAudioAlertAtRef.current = Date.now();
        playAlertSound(audioSettings, "waspada");
      }
      addAuditLog(
        "Skenario kemacetan disimulasikan",
        "Zona B",
        "Kepadatan naik ke 88%",
        "Sistem Cloud",
      );
      showToast("Simulasi kemacetan koridor diaktifkan.");
    } else if (fault === "overheat") {
      setRobots((prev) =>
        prev.map((r, idx) =>
          idx === 0 || idx === 1
            ? {
                ...r,
                motorTempC: 72.5,
                riskScore: 86,
                status: "terkendala",
                anomalyTag: "Lonjakan suhu motor ekstrem",
              }
            : r,
        ),
      );
      if (audioSettings.notifyOnCritical) {
        lastAudioAlertAtRef.current = Date.now();
        playAlertSound(audioSettings, "kritis");
      }
      addAuditLog(
        "Skenario panas berlebih disimulasikan",
        "2 unit berat",
        "Suhu mencapai 72,5°C",
        "Sistem Cloud",
      );
      showToast("Simulasi panas berlebih motor diaktifkan.");
    } else {
      setRobots((prev) =>
        prev.map((r, idx) =>
          idx === 3 || idx === 8
            ? {
                ...r,
                lidarConfidence: 68,
                latencyMs: 58,
                riskScore: 79,
                status: "terkendala",
                anomalyTag: "Oklusi berat sensor LiDAR",
              }
            : r,
        ),
      );
      if (audioSettings.notifyOnCritical) {
        lastAudioAlertAtRef.current = Date.now();
        playAlertSound(audioSettings, "kritis");
      }
      addAuditLog(
        "Skenario degradasi LiDAR disimulasikan",
        "2 unit",
        "Kepercayaan sensor turun ke 68%",
        "Sistem Cloud",
      );
      showToast("Simulasi degradasi LiDAR diaktifkan.");
    }
  }

  function handleRobotCommand(
    robotId: string,
    command: "charge" | "reroute" | "calibrate" | "toggle_standby",
  ) {
    const targetRobot = robots.find((r) => r.id === robotId);
    if (!targetRobot) return;

    setRobots((prev) =>
      prev.map((r) => {
        if (r.id !== robotId) return r;
        if (command === "charge") {
          return {
            ...r,
            status: "mengisi",
            targetX: 16 + Math.random() * 14,
            targetY: 64 + Math.random() * 16,
            speedMs: 0,
            activeTask: "Menuju teluk pengisian cepat",
            anomalyTag: null,
          };
        }
        if (command === "reroute") {
          return {
            ...r,
            targetX: r.scale === "kecil" ? 80 : 18,
            targetY: r.scale === "kecil" ? 72 : 24,
            status: r.status === "terkendala" ? "waspada" : "aktif",
            riskScore: Math.max(12, r.riskScore - 22),
            anomalyTag: null,
          };
        }
        if (command === "calibrate") {
          return {
            ...r,
            lidarConfidence: 98,
            latencyMs: Math.max(12, r.latencyMs - 14),
            riskScore: Math.max(10, r.riskScore - 24),
            status: "aktif",
            anomalyTag: null,
          };
        }
        const toStandby = r.status !== "siaga";
        return {
          ...r,
          status: toStandby ? "siaga" : "aktif",
          speedMs: toStandby ? 0 : 1.6,
        };
      }),
    );

    const label =
      command === "charge"
        ? "Dialihkan ke pengisian daya"
        : command === "reroute"
          ? "Rute dialihkan"
          : command === "calibrate"
            ? "Kalibrasi LiDAR selesai"
            : targetRobot.status === "siaga"
              ? "Unit diaktifkan kembali"
              : "Unit disiagakan";
    addAuditLog(label, targetRobot.name, "Perintah diterima unit", "Operator");
    showToast(`${targetRobot.name}: ${label}.`);
  }

  function handleAddRobot(payload: {
    name: string;
    scale: FleetScale;
    type: RobotType;
    hubId: string;
    maxPayloadKg: number;
  }) {
    const hub = INITIAL_HUBS.find((h) => h.id === payload.hubId) || INITIAL_HUBS[0];
    const prefix = payload.scale === "besar" ? "KR-B" : "KR-K";
    const num = String(robots.length + 1).padStart(2, "0");
    const newRobot: RobotUnit = {
      id: `${prefix}${num}`,
      name: payload.name,
      scale: payload.scale,
      type: payload.type,
      hubId: hub.id,
      hubName: hub.name,
      zoneId: payload.scale === "besar" ? "Z-A" : "Z-D",
      status: "aktif",
      x: payload.scale === "besar" ? 20 : 80,
      y: payload.scale === "besar" ? 24 : 74,
      targetX: 52,
      targetY: 46,
      headingDeg: 90,
      battery: 98,
      motorTempC: 35,
      lidarConfidence: 99,
      payloadKg: Math.round(payload.maxPayloadKg * 0.45),
      maxPayloadKg: payload.maxPayloadKg,
      speedMs: payload.scale === "besar" ? 1.8 : 2.5,
      latencyMs: 13,
      riskScore: 8,
      cyclesCompleted: 0,
      activeTask: "Kalibrasi awal & siap penugasan",
      taskProgress: 10,
      anomalyTag: null,
      firmware: "OS 4.2.1",
      tempHistory: [34, 34, 34, 35, 35, 35, 35],
      batteryHistory: [100, 100, 99, 99, 99, 98, 98],
      imageUrl: getImageForRobotType(payload.type),
    };
    setRobots((prev) => [newRobot, ...prev]);
    addAuditLog("Unit baru didaftarkan", newRobot.name, hub.name, "Operator");
    showToast(`Unit ${newRobot.name} berhasil ditambahkan ke armada.`);
  }

  function handleCreateMission(payload: {
    title: string;
    scale: FleetScale;
    origin: string;
    destination: string;
    assignedRobotId: string;
    priority: "tinggi" | "normal" | "rendah";
    payloadKg: number;
  }) {
    const robot = robots.find((r) => r.id === payload.assignedRobotId);
    const mission: MissionItem = {
      id: `MS-${906 + missions.length}`,
      title: payload.title,
      scale: payload.scale,
      hubName: robot?.hubName || "Mega Gudang Cikarang",
      origin: payload.origin,
      destination: payload.destination,
      assignedRobotId: payload.assignedRobotId,
      assignedRobotName: robot?.name || payload.assignedRobotId,
      priority: payload.priority,
      status: "berjalan",
      progress: 8,
      etaMinutes: 14,
      payloadKg: payload.payloadKg,
      createdAt: new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    setMissions((prev) => [mission, ...prev]);
    if (robot) {
      setRobots((prev) =>
        prev.map((r) =>
          r.id === robot.id
            ? {
                ...r,
                activeTask: payload.title,
                payloadKg: Math.min(r.maxPayloadKg, payload.payloadKg),
                taskProgress: 8,
                status: r.status === "siaga" ? "aktif" : r.status,
              }
            : r,
        ),
      );
    }
    addAuditLog("Misi baru ditugaskan", mission.id, payload.title, "Operator");
    showToast(`Misi "${payload.title}" dikirim ke ${mission.assignedRobotName}.`);
  }

  function handleCompleteMission(missionId: string) {
    setMissions((prev) =>
      prev.map((m) =>
        m.id === missionId
          ? { ...m, status: "selesai", progress: 100, etaMinutes: 0 }
          : m,
      ),
    );
    addAuditLog("Misi ditandai selesai", missionId, "Status diperbarui", "Operator");
    showToast(`Misi ${missionId} ditandai tuntas.`);
  }

  async function handleAskAi(questionText: string) {
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: questionText,
      timestamp: new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatLoading(true);
    setChatError(null);

    try {
      const res = await fetch("/api/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: questionText,
          history: chatMessages.slice(-4).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          context: {
            totalUnits: robots.length,
            avgBattery: kpis.avgBattery,
            slaPercent: kpis.sla,
            zones: zones.map((z) => ({
              id: z.id,
              congestion: z.congestionLevel,
            })),
            units: robots.map((r) => ({
              id: r.id,
              name: r.name,
              scale: r.scale,
              hub: r.hubName,
              status: r.status,
              battery: Math.round(r.battery),
              motorTempC: r.motorTempC,
              lidar: r.lidarConfidence,
              riskScore: r.riskScore,
              anomaly: r.anomalyTag,
            })),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mendapatkan jawaban AI.");
      }
      setChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.answer,
          timestamp: new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : "Gagal menghubungi layanan AI.",
      );
    } finally {
      setChatLoading(false);
    }
  }

  function runSingleAssistantAction(action: AssistantAction) {
    switch (action.type) {
      case "navigate":
        if (
          action.view &&
          [
            "overview",
            "fleet",
            "analytics",
            "predictions",
            "operations",
            "blueprints",
            "sdgs",
          ].includes(action.view)
        ) {
          setActiveView(action.view);
          showToast(`Berpindah ke halaman ${VIEW_TITLES[action.view]}.`);
        }
        break;
      case "filter_scale":
        if (
          action.scale &&
          ["semua", "besar", "kecil"].includes(action.scale)
        ) {
          setScaleFilter(action.scale);
          setActiveView("overview");
          showToast(
            action.scale === "semua"
              ? "Menampilkan semua skala armada."
              : `Filter difokuskan ke armada skala ${action.scale}.`,
          );
        }
        break;
      case "charge_unit":
        if (action.targetId) handleRobotCommand(action.targetId, "charge");
        break;
      case "reroute_unit":
        if (action.targetId) handleRobotCommand(action.targetId, "reroute");
        break;
      case "calibrate_unit":
        if (action.targetId) handleRobotCommand(action.targetId, "calibrate");
        break;
      case "inspect_unit":
        if (action.targetId && robots.some((r) => r.id === action.targetId)) {
          setSelectedRobotId(action.targetId);
        }
        break;
      case "mitigate_all": {
        const pending = mergedPredictions.filter((p) => !p.applied);
        if (pending.length === 0) {
          showToast("Tidak ada gangguan aktif yang perlu dimitigasi.");
          break;
        }
        let nextRobots = robots;
        let nextZones = zones;
        const idsToMark: string[] = [];
        for (const p of pending) {
          const out = applyMitigationToFleet(
            nextRobots,
            nextZones,
            p.actionType,
            p.targetUnitIds,
          );
          nextRobots = out.robots;
          nextZones = out.zones;
          idsToMark.push(p.id);
        }
        setRobots(nextRobots);
        setZones(nextZones);
        setAppliedPredIds((prev) => Array.from(new Set([...prev, ...idsToMark])));
        addAuditLog(
          `Mitigasi massal (${pending.length} prediksi)`,
          "Seluruh zona terdampak",
          "Dijalankan via Asisten Robot",
          "Mesin Prediksi",
        );
        showToast(`${pending.length} mitigasi gangguan berhasil diterapkan.`);
        break;
      }
      case "run_prediction":
        void handleRunAiAnalysis();
        break;
      case "inject_fault":
        if (
          action.fault &&
          ["congestion", "overheat", "lidar"].includes(action.fault)
        ) {
          handleInjectFault(action.fault);
        }
        break;
      case "toggle_simulation":
        setSimPlaying((v) => {
          showToast(v ? "Simulasi telemetri dijeda." : "Simulasi telemetri dilanjutkan.");
          return !v;
        });
        break;
    }
  }

  function handleExecuteAssistantAction(
    messageId: string,
    actionIndex: number,
    action: AssistantAction,
  ) {
    runSingleAssistantAction(action);
    setAssistantMessages((prev) =>
      prev.map((m) =>
        m.id !== messageId || !m.actions
          ? m
          : {
              ...m,
              actions: m.actions.map((a, idx) =>
                idx === actionIndex ? { ...a, executed: true } : a,
              ),
            },
      ),
    );
  }

  async function handleSendAssistantMessage(text: string) {
    const userMsg: AssistantMessage = {
      id: `au-${Date.now()}`,
      role: "user",
      text,
      timestamp: new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    setAssistantMessages((prev) => [...prev, userMsg]);
    setAssistantLoading(true);
    setAssistantError(null);

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: assistantMessages.slice(-4).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          context: {
            activeView,
            scaleFilter,
            simPlaying,
            totalUnits: robots.length,
            operationalUnits: kpis.operational,
            avgBattery: kpis.avgBattery,
            slaPercent: kpis.sla,
            activeAlertCount,
            zones: zones.map((z) => ({
              id: z.id,
              name: z.name,
              congestion: z.congestionLevel,
            })),
            units: robots.map((r) => ({
              id: r.id,
              name: r.name,
              scale: r.scale,
              hub: r.hubName,
              zone: r.zoneId,
              status: r.status,
              battery: Math.round(r.battery),
              motorTempC: r.motorTempC,
              lidar: r.lidarConfidence,
              riskScore: r.riskScore,
              anomaly: r.anomalyTag,
            })),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menghubungi Asisten Robot.");
      }

      const rawActions: AssistantAction[] = Array.isArray(data.actions)
        ? data.actions
        : [];
      const shouldAuto = Boolean(data.executeImmediately) && rawActions.length > 0;

      const preparedActions: AssistantAction[] = rawActions.map((act) => {
        if (shouldAuto) {
          runSingleAssistantAction(act);
          return { ...act, executed: true };
        }
        return act;
      });

      const validMoods: AssistantMood[] = ["nominal", "fokus", "waspada", "siaga"];
      const mood: AssistantMood = validMoods.includes(data.mood)
        ? data.mood
        : "nominal";

      setAssistantMessages((prev) => [
        ...prev,
        {
          id: `aa-${Date.now()}`,
          role: "assistant",
          text: data.reply,
          timestamp: new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          mood,
          actions: preparedActions,
        },
      ]);
    } catch (err) {
      setAssistantError(
        err instanceof Error
          ? err.message
          : "Tidak dapat terhubung ke layanan Asisten Robot.",
      );
    } finally {
      setAssistantLoading(false);
    }
  }

  const selectedRobot = useMemo(
    () => robots.find((r) => r.id === selectedRobotId) || null,
    [robots, selectedRobotId],
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        alertCount={activeAlertCount}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
        audioEnabled={audioSettings.enabled}
        onOpenAudioSettings={() => setAudioModalOpen(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen">
        {/* Top Bar Contract: clean single row with breadcrumbs on left, at most 2 actions on right */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka navigasi"
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap shrink-0">
                Kinetika Cloud
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">
                /
              </span>
              <span className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {VIEW_TITLES[activeView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSimPlaying((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {simPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Jeda Telemetri</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Lanjutkan</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleRunAiAnalysis}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 px-3.5 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              {aiLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
              )}
              Analisis AI
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {toastText && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/40 px-4 py-2.5 text-xs font-medium text-blue-900 dark:text-blue-200"
            >
              {toastText}
            </div>
          )}

          {activeView === "overview" && (
            <div className="space-y-6">
              {/* Heading + workspace filter toolbar */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                    Pusat Kendali Armada Real-Time
                  </h1>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Pemantauan lintas hub skala besar dan mikro dengan deteksi gangguan prediktif berbasis cloud.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                    {(
                      [
                        { id: "semua", label: "Semua" },
                        { id: "besar", label: "Skala Besar" },
                        { id: "kecil", label: "Skala Kecil" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setScaleFilter(opt.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          scaleFilter === opt.id
                            ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
                    {([1, 2] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => setSimSpeed(spd)}
                        className={`rounded-md px-2.5 py-1 text-xs font-mono font-medium transition-colors ${
                          simSpeed === spd
                            ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                            : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 4-column hairline KPI strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
                <div className="p-5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Unit Beroperasi
                  </p>
                  <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {kpis.operational}
                    <span className="text-base font-normal text-slate-400">
                      /{kpis.total}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {kpis.charging} unit mengisi daya
                  </p>
                </div>

                <div className="p-5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Utilisasi Muatan
                  </p>
                  <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {kpis.loadPct}%
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Rata-rata baterai {kpis.avgBattery}%
                  </p>
                </div>

                <div className="p-5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ketepatan Waktu SLA
                  </p>
                  <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {kpis.sla}%
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Target operasional 98,0%
                  </p>
                </div>

                <div className="p-5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Risiko Gangguan Aktif
                  </p>
                  <p
                    className={`mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums ${
                      activeAlertCount > 0
                        ? "text-amber-700 dark:text-amber-400"
                        : "text-slate-900 dark:text-slate-100"
                    }`}
                  >
                    {activeAlertCount}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {kpis.troubled} unit berstatus terkendala
                  </p>
                </div>
              </div>

              {/* Primary Spatial Map + Prediction Queue */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
                <div className="xl:col-span-8">
                  <SpatialFleetMap
                    robots={robots}
                    zones={zones}
                    selectedRobotId={selectedRobotId}
                    onSelectRobot={setSelectedRobotId}
                    scaleFilter={scaleFilter}
                  />
                </div>

                <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                        Prediksi Gangguan
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Tindakan mitigasi mandiri siap eksekusi
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveView("predictions")}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                    >
                      Semua
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto">
                    {mergedPredictions.length === 0 ? (
                      <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
                        Tidak ada anomali signifikan terdeteksi pada saat ini.
                      </div>
                    ) : (
                      mergedPredictions.slice(0, 4).map((pred) => (
                        <div key={pred.id} className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span
                              className={`font-semibold capitalize ${getSeverityTextColor(
                                pred.severity,
                              )}`}
                            >
                              {pred.severity} · {pred.category}
                            </span>
                            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {pred.probability}% · {pred.etaMinutes} mnt
                            </span>
                          </div>
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                            {pred.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {pred.rootCause}
                          </p>
                          <div className="pt-1 flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] text-slate-400 truncate">
                              {pred.targetUnitIds.slice(0, 3).join(", ") ||
                                pred.affectedZone}
                            </span>
                            <button
                              type="button"
                              disabled={pred.applied}
                              onClick={() => handleApplyMitigation(pred)}
                              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                pred.applied
                                  ? "text-emerald-700 dark:text-emerald-400 cursor-default"
                                  : "bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white"
                              }`}
                            >
                              {pred.applied ? "Diterapkan" : "Mitigasi"}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Live Streaming Charts */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                        Throughput Real-Time & Proyeksi
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Kecepatan penyelesaian tugas gabungan (tugas/jam)
                      </p>
                    </div>
                  </div>
                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={telemetryHistory}
                        margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="throughputFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#1d4ed8" stopOpacity={0.18} />
                            <stop offset="95%" stopColor="#1d4ed8" stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#e2e8f0"
                          className="dark:opacity-15"
                        />
                        <XAxis
                          dataKey="time"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          minTickGap={22}
                        />
                        <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: "8px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12px",
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="throughput"
                          name="Aktual"
                          stroke="#1d4ed8"
                          strokeWidth={2}
                          fill="url(#throughputFill)"
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="forecast"
                          name="Proyeksi"
                          stroke="#64748b"
                          strokeWidth={1.75}
                          strokeDasharray="4 4"
                          dot={false}
                          isAnimationActive={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <div className="mb-4">
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      Kesehatan Baterai & Suhu Rata-rata
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Pemantauan drift termal dan SOC lintas seluruh unit aktif
                    </p>
                  </div>
                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={telemetryHistory}
                        margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#e2e8f0"
                          className="dark:opacity-15"
                        />
                        <XAxis
                          dataKey="time"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          minTickGap={22}
                        />
                        <YAxis tick={{ fontSize: 11, fill: "#64748b" }} domain={[20, 100]} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: "8px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12px",
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="avgBattery"
                          name="Rata-rata Baterai (%)"
                          stroke="#16a34a"
                          strokeWidth={2}
                          dot={false}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="avgTemp"
                          name="Suhu Motor (°C)"
                          stroke="#d97706"
                          strokeWidth={2}
                          dot={false}
                          isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeView === "fleet" && (
            <FleetTableView
              robots={robots}
              hubs={INITIAL_HUBS}
              onSelectRobot={setSelectedRobotId}
              onAddRobot={handleAddRobot}
            />
          )}

          {activeView === "analytics" && (
            <AnalyticsView robots={robots} zones={zones} />
          )}

          {activeView === "predictions" && (
            <PredictionsView
              predictions={mergedPredictions}
              aiAnalysis={aiAnalysis}
              aiLoading={aiLoading}
              aiError={aiError}
              onRunAiAnalysis={handleRunAiAnalysis}
              onApplyMitigation={handleApplyMitigation}
              onInjectFault={handleInjectFault}
              auditLogs={auditLogs}
              chatMessages={chatMessages}
              chatLoading={chatLoading}
              chatError={chatError}
              onAskAi={handleAskAi}
              audioEnabled={audioSettings.enabled}
              onOpenAudioSettings={() => setAudioModalOpen(true)}
            />
          )}

          {activeView === "operations" && (
            <OperationsView
              hubs={INITIAL_HUBS}
              robots={robots}
              missions={missions}
              onCreateMission={handleCreateMission}
              onCompleteMission={handleCompleteMission}
            />
          )}

          {activeView === "blueprints" && (
            <LocalRobotsView
              onDeployConcept={(concept: LocalRobotConcept) => {
                const countSame = robots.filter(
                  (r) => r.type === concept.robotType,
                ).length;
                const prefix =
                  concept.id === "barista"
                    ? "KR-BR"
                    : concept.id === "runner"
                      ? "KR-UM"
                      : "KR-AG";
                const newId = `${prefix}${String(countSame + 1).padStart(2, "0")}`;
                const unitName = `${concept.defaultUnitName.split("-")[0]}-${String(
                  countSame + 1,
                ).padStart(2, "0")}`;
                const hub =
                  concept.id === "agritech"
                    ? INITIAL_HUBS[3]
                    : INITIAL_HUBS[2];
                const newUnit: RobotUnit = {
                  id: newId,
                  name: unitName,
                  scale: "kecil",
                  type: concept.robotType,
                  hubId: hub.id,
                  hubName: hub.name,
                  zoneId: "Z-D",
                  status: "aktif",
                  x: 76 + (countSame % 3) * 5,
                  y: 62 + (countSame % 3) * 6,
                  targetX: 82,
                  targetY: 76,
                  headingDeg: 135,
                  battery: 96,
                  motorTempC: 36,
                  lidarConfidence: 98,
                  payloadKg: Math.round(concept.payloadKg * 0.5),
                  maxPayloadKg: concept.payloadKg,
                  speedMs: concept.id === "barista" ? 0.3 : 1.9,
                  latencyMs: 14,
                  riskScore: 10,
                  cyclesCompleted: 1,
                  activeTask:
                    concept.id === "barista"
                      ? "Meracik kopi gula aren & uji sanitasi pompa"
                      : concept.id === "runner"
                        ? "Antar pesanan meja & sapaan promo interaktif"
                        : "Pemindaian daun bedengan & irigasi mikro",
                  taskProgress: 20,
                  anomalyTag: null,
                  firmware: "Edge OS 1.0",
                  tempHistory: [34, 34, 35, 35, 35, 36, 36],
                  batteryHistory: [100, 99, 99, 98, 97, 97, 96],
                  imageUrl: concept.imageUrl,
                };
                setRobots((prev) => [newUnit, ...prev]);
                setSelectedRobotId(newUnit.id);
                setActiveView("overview");
                addAuditLog(
                  `Konsep lokal diuji: ${concept.shortTitle}`,
                  unitName,
                  hub.name,
                  "Operator",
                );
                showToast(
                  `${unitName} (${concept.shortTitle}) berhasil ditambahkan dan siap dipantau di peta.`,
                );
              }}
              onConsultConcept={(question: string) => {
                setAssistantOpen(true);
                void handleSendAssistantMessage(question);
              }}
            />
          )}

          {activeView === "sdgs" && (
            <SdgsView
              robots={robots}
              hubs={INITIAL_HUBS}
              missions={missions}
              onConsultSdgs={(prompt: string) => {
                setAssistantOpen(true);
                void handleSendAssistantMessage(prompt);
              }}
            />
          )}
        </main>
      </div>

      <RobotInspectorDrawer
        robot={selectedRobot}
        onClose={() => setSelectedRobotId(null)}
        onCommand={handleRobotCommand}
      />

      <VirtualAssistantRobot
        open={assistantOpen}
        onToggleOpen={setAssistantOpen}
        messages={assistantMessages}
        loading={assistantLoading}
        error={assistantError}
        activeAlertCount={activeAlertCount}
        onSendMessage={handleSendAssistantMessage}
        onExecuteAction={handleExecuteAssistantAction}
        onClearHistory={() => {
          setAssistantMessages([]);
          setAssistantError(null);
        }}
      />

      <AudioAlertModal
        open={audioModalOpen}
        settings={audioSettings}
        onChange={setAudioSettings}
        onClose={() => setAudioModalOpen(false)}
      />
    </div>
  );
}
