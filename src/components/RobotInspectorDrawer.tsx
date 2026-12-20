import { useState } from "react";
import {
  BatteryCharging,
  Compass,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  X,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  Tooltip,
  YAxis,
} from "recharts";
import { getStatusLabel, getStatusTextColor } from "../lib/fleetEngine";
import type { RobotUnit } from "../types/fleet";

interface RobotInspectorDrawerProps {
  robot: RobotUnit | null;
  onClose: () => void;
  onCommand: (
    robotId: string,
    command: "charge" | "reroute" | "calibrate" | "toggle_standby",
  ) => void;
}

export function RobotInspectorDrawer({
  robot,
  onClose,
  onCommand,
}: RobotInspectorDrawerProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!robot) return null;

  const historyData = robot.tempHistory.map((temp, idx) => ({
    step: `T-${robot.tempHistory.length - 1 - idx}`,
    suhu: temp,
    baterai: robot.batteryHistory[idx] ?? robot.battery,
  }));

  const loadPercent = Math.round(
    (robot.payloadKg / Math.max(1, robot.maxPayloadKg)) * 100,
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label={`Inspeksi unit ${robot.name}`}
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl overflow-y-auto"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
              {robot.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono">{robot.id}</span> ·{" "}
              {robot.scale === "besar" ? "Skala Besar" : "Skala Kecil"} ·{" "}
              <span className={`font-medium ${getStatusTextColor(robot.status)}`}>
                {getStatusLabel(robot.status)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel inspeksi"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 aspect-[4/3]">
            {imgFailed ? (
              <div className="flex h-full w-full items-center justify-center p-4 text-center text-sm text-slate-500 dark:text-slate-400">
                {robot.type} · {robot.hubName}
              </div>
            ) : (
              <img
                src={robot.imageUrl}
                alt={`${robot.name} - ${robot.type}`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            )}
          </div>

          {robot.anomalyTag && (
            <div className="rounded-lg border border-amber-300/70 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-950/30 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
              <p className="font-medium">Indikasi Anomali Terdeteksi</p>
              <p className="text-xs mt-0.5 text-amber-800 dark:text-amber-300">
                {robot.anomalyTag}. Skor risiko saat ini{" "}
                <span className="font-mono font-semibold tabular-nums">
                  {robot.riskScore}/100
                </span>
                .
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-slate-200 dark:border-slate-800 py-5">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Baterai (SOC)
              </p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {Math.round(robot.battery)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Suhu Motor
              </p>
              <p
                className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                  robot.motorTempC >= 64
                    ? "text-red-700 dark:text-red-400"
                    : robot.motorTempC >= 55
                      ? "text-amber-700 dark:text-amber-400"
                      : "text-slate-900 dark:text-slate-100"
                }`}
              >
                {robot.motorTempC.toFixed(1)}°C
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Presisi LiDAR
              </p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {robot.lidarConfidence}%
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Utilisasi Muatan
              </p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {loadPercent}%
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {robot.payloadKg} / {robot.maxPayloadKg} kg
              </p>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Tipe Unit</span>
              <span className="font-medium text-slate-900 dark:text-slate-100 text-right">
                {robot.type}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Lokasi Hub</span>
              <span className="font-medium text-slate-900 dark:text-slate-100 text-right">
                {robot.hubName}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Zona / Kecepatan</span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 text-right">
                {robot.zoneId} · {robot.speedMs.toFixed(1)} m/d
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Latensi Kontrol</span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 text-right">
                {robot.latencyMs} ms
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Tugas Aktif</span>
              <span className="font-medium text-slate-900 dark:text-slate-100 text-right max-w-[210px]">
                {robot.activeTask}
              </span>
            </div>
            <div className="pt-2">
              <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
                <span>Progres Misi</span>
                <span className="font-mono tabular-nums">{robot.taskProgress}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 dark:bg-blue-500 transition-all duration-300"
                  style={{ width: `${robot.taskProgress}%` }}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Tren Suhu Motor (°C) & Baterai (%)
            </p>
            <div className="h-32 w-full rounded-lg border border-slate-200 dark:border-slate-800 p-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historyData}>
                  <YAxis hide domain={["dataMin - 5", "dataMax + 5"]} />
                  <Tooltip
                    contentStyle={{
                      fontSize: "12px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="suhu"
                    name="Suhu (°C)"
                    stroke="#D97706"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="baterai"
                    name="Baterai (%)"
                    stroke="#2563EB"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Kendali Langsung
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onCommand(robot.id, "reroute")}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Compass className="h-3.5 w-3.5 shrink-0" />
                Alihkan Rute
              </button>
              <button
                type="button"
                onClick={() => onCommand(robot.id, "charge")}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <BatteryCharging className="h-3.5 w-3.5 shrink-0" />
                Isi Daya
              </button>
              <button
                type="button"
                onClick={() => onCommand(robot.id, "calibrate")}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                Kalibrasi LiDAR
              </button>
              <button
                type="button"
                onClick={() => onCommand(robot.id, "toggle_standby")}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors whitespace-nowrap"
              >
                {robot.status === "siaga" ? (
                  <>
                    <PlayCircle className="h-3.5 w-3.5 shrink-0" />
                    Aktifkan
                  </>
                ) : (
                  <>
                    <PauseCircle className="h-3.5 w-3.5 shrink-0" />
                    Siagakan
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
