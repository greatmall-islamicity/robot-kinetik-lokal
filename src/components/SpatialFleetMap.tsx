import { useState } from "react";
import { Layers, Maximize2 } from "lucide-react";
import type { FleetScale, RobotUnit, SpatialZone } from "../types/fleet";

interface SpatialFleetMapProps {
  robots: RobotUnit[];
  zones: SpatialZone[];
  selectedRobotId: string | null;
  onSelectRobot: (robotId: string) => void;
  scaleFilter: "semua" | FleetScale;
}

function getMarkerStroke(status: RobotUnit["status"]): string {
  switch (status) {
    case "terkendala":
      return "#DC2626";
    case "waspada":
      return "#D97706";
    case "mengisi":
      return "#2563EB";
    case "siaga":
      return "#64748B";
    default:
      return "#16A34A";
  }
}

export function SpatialFleetMap({
  robots,
  zones,
  selectedRobotId,
  onSelectRobot,
  scaleFilter,
}: SpatialFleetMapProps) {
  const [showCongestion, setShowCongestion] = useState(true);
  const [showLabels, setShowLabels] = useState(true);

  const visibleRobots =
    scaleFilter === "semua"
      ? robots
      : robots.filter((r) => r.scale === scaleFilter);

  const selectedRobot = robots.find((r) => r.id === selectedRobotId) || null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Peta Spasial Armada
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {visibleRobots.length} unit terpantau · Klik marker untuk inspeksi & kendali
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCongestion((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showCongestion
                ? "border-blue-600/30 bg-blue-50 text-blue-700 dark:border-blue-400/30 dark:bg-blue-950/50 dark:text-blue-300"
                : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" />
            Peta Kepadatan
          </button>
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showLabels
                ? "border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Maximize2 className="h-3.5 w-3.5 shrink-0" />
            Label Unit
          </button>
        </div>
      </div>

      <div className="relative bg-slate-50 dark:bg-slate-950 p-3 sm:p-4">
        <div className="w-full aspect-[16/9] min-h-[280px] max-h-[460px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid meet"
            className="h-full w-full select-none"
            role="img"
            aria-label="Denah spasial real-time zona gudang dan posisi unit robot otonom"
          >
            <defs>
              <pattern
                id="floor-grid"
                width="5"
                height="5"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 5 0 L 0 0 0 5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.14"
                  className="text-slate-200 dark:text-slate-800"
                />
              </pattern>
            </defs>

            <rect x="0" y="0" width="100" height="100" fill="url(#floor-grid)" />

            {/* Subtle corridor guide lanes */}
            <path
              d="M 38 27 L 69 27 M 38 71 L 69 71 M 53.5 8 L 53.5 90"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.4"
              strokeDasharray="1.5 1.5"
              className="text-slate-300 dark:text-slate-700"
            />

            {/* Zones */}
            {zones.map((zone) => {
              const highCong = zone.congestionLevel >= 65;
              const medCong = zone.congestionLevel >= 45 && zone.congestionLevel < 65;
              const fillClass = showCongestion
                ? highCong
                  ? "fill-red-500/10 stroke-red-400/60 dark:fill-red-500/15 dark:stroke-red-500/50"
                  : medCong
                    ? "fill-amber-500/10 stroke-amber-400/60 dark:fill-amber-500/15 dark:stroke-amber-500/45"
                    : zone.kind === "charging"
                      ? "fill-blue-500/[0.06] stroke-blue-300/60 dark:fill-blue-500/10 dark:stroke-blue-500/40"
                      : "fill-slate-100/70 stroke-slate-300/80 dark:fill-slate-800/40 dark:stroke-slate-700"
                : "fill-slate-100/60 stroke-slate-300/80 dark:fill-slate-800/35 dark:stroke-slate-700";

              return (
                <g key={zone.id}>
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.w}
                    height={zone.h}
                    rx="1.8"
                    strokeWidth="0.35"
                    className={`${fillClass} transition-colors duration-300`}
                  />
                  <text
                    x={zone.x + 2}
                    y={zone.y + 4.4}
                    fontSize="2.2"
                    fontWeight="600"
                    className="fill-slate-600 dark:fill-slate-400"
                  >
                    {zone.shortLabel}
                  </text>
                  {showCongestion && (
                    <text
                      x={zone.x + zone.w - 2}
                      y={zone.y + 4.4}
                      fontSize="2.0"
                      textAnchor="end"
                      className={`font-mono ${
                        highCong
                          ? "fill-red-700 dark:fill-red-400"
                          : medCong
                            ? "fill-amber-700 dark:fill-amber-400"
                            : "fill-slate-500 dark:fill-slate-400"
                      }`}
                    >
                      {zone.congestionLevel}% padat
                    </text>
                  )}
                </g>
              );
            })}

            {/* Selected robot path vector */}
            {selectedRobot && (
              <g>
                <line
                  x1={selectedRobot.x}
                  y1={selectedRobot.y}
                  x2={selectedRobot.targetX}
                  y2={selectedRobot.targetY}
                  stroke="#1D4ED8"
                  strokeWidth="0.45"
                  strokeDasharray="1.4 1.2"
                />
                <circle
                  cx={selectedRobot.targetX}
                  cy={selectedRobot.targetY}
                  r="1.1"
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth="0.4"
                />
              </g>
            )}

            {/* Robots */}
            {visibleRobots.map((robot) => {
              const isSelected = robot.id === selectedRobotId;
              const stroke = getMarkerStroke(robot.status);
              const size = robot.scale === "besar" ? 2.1 : 1.55;

              return (
                <g
                  key={robot.id}
                  onClick={() => onSelectRobot(robot.id)}
                  role="button"
                  tabIndex={0}
                  aria-label={`${robot.name}, status ${robot.status}, baterai ${Math.round(robot.battery)}%`}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectRobot(robot.id);
                    }
                  }}
                  style={{
                    transform: `translate(${robot.x}px, ${robot.y}px)`,
                    transition: "transform 1.1s linear",
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {isSelected && (
                    <circle
                      r={size + 1.45}
                      fill="none"
                      stroke="#1D4ED8"
                      strokeWidth="0.45"
                      opacity="0.85"
                    />
                  )}
                  <circle
                    r={size}
                    className="fill-white dark:fill-slate-900"
                    stroke={stroke}
                    strokeWidth={isSelected ? "0.7" : "0.55"}
                  />
                  {/* Directional heading notch */}
                  <g transform={`rotate(${robot.headingDeg})`}>
                    <polygon
                      points={`0,${-size * 0.65} ${size * 0.36},${size * 0.25} ${-size * 0.36},${size * 0.25}`}
                      fill={stroke}
                    />
                  </g>
                  {showLabels && (
                    <text
                      y={size + 2.8}
                      textAnchor="middle"
                      fontSize="1.95"
                      fontWeight={isSelected ? "700" : "500"}
                      className="fill-slate-800 dark:fill-slate-200 font-mono pointer-events-none"
                    >
                      {robot.name}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full border-2 border-emerald-600" />
              Aktif
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full border-2 border-amber-600" />
              Waspada
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full border-2 border-red-600" />
              Terkendala
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full border-2 border-blue-600" />
              Mengisi Daya
            </span>
          </div>
          <span className="tabular-nums">
            Lingkaran besar: Skala Besar · Lingkaran kecil: Skala Kecil
          </span>
        </div>
      </div>
    </div>
  );
}
