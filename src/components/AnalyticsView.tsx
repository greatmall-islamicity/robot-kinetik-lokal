import { useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import {
  PREDICTIVE_ENERGY_COMPARISON,
  PREDICTIVE_HORIZON_DATA,
} from "../lib/fleetData";
import type { RobotUnit, SpatialZone } from "../types/fleet";

interface AnalyticsViewProps {
  robots: RobotUnit[];
  zones: SpatialZone[];
}

export function AnalyticsView({ robots, zones }: AnalyticsViewProps) {
  const [horizon, setHorizon] = useState<"6h" | "24h" | "7d">("24h");

  const horizonData = PREDICTIVE_HORIZON_DATA[horizon];

  const scatterLarge = robots
    .filter((r) => r.scale === "besar")
    .map((r) => ({
      name: r.name,
      suhu: r.motorTempC,
      baterai: Math.round(r.battery),
      risiko: r.riskScore,
    }));

  const scatterSmall = robots
    .filter((r) => r.scale === "kecil")
    .map((r) => ({
      name: r.name,
      suhu: r.motorTempC,
      baterai: Math.round(r.battery),
      risiko: r.riskScore,
    }));

  const avgTemp = (
    robots.reduce((acc, r) => acc + r.motorTempC, 0) / Math.max(1, robots.length)
  ).toFixed(1);
  const avgLidar = Math.round(
    robots.reduce((acc, r) => acc + r.lidarConfidence, 0) /
      Math.max(1, robots.length),
  );
  const avgRisk = Math.round(
    robots.reduce((acc, r) => acc + r.riskScore, 0) / Math.max(1, robots.length),
  );
  const peakCong = Math.max(...zones.map((z) => z.congestionLevel));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Analitik Prediktif Armada
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Proyeksi risiko gangguan, efisiensi energi lintas skala, dan korelasi termal terhadap daya tahan baterai.
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-1 self-start sm:self-auto">
          {(
            [
              { id: "6h", label: "6 Jam" },
              { id: "24h", label: "24 Jam" },
              { id: "7d", label: "7 Hari" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setHorizon(opt.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                horizon === opt.id
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary metric strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Indeks Risiko Rata-rata
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {avgRisk}
            <span className="text-sm font-normal text-slate-500">/100</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Agresif &gt; 65 memicu mitigasi
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Suhu Motor Rata-rata
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {avgTemp}°C
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Batas aman operasional 62°C
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Kepercayaan LiDAR Armada
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {avgLidar}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Fusi optik & IMU real-time
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Puncak Kepadatan Zona
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {peakCong}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Terpantau pada koridor utama
          </p>
        </div>
      </div>

      {/* Main Predictive Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Proyeksi Probabilitas Gangguan
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Rentang ketidakpastian atas-bawah dan estimasi risiko puncak pada jendela {horizon === "6h" ? "6 jam" : horizon === "24h" ? "24 jam" : "7 hari"}.
            </p>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={horizonData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" />
                <XAxis dataKey="window" tick={{ fontSize: 12, fill: "#64748b" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#64748b" }} unit="%" />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #cbd5e1",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="batasAtas"
                  name="Batas Atas (%)"
                  stroke="#f59e0b"
                  strokeOpacity={0.45}
                  strokeDasharray="3 3"
                  fill="#f59e0b"
                  fillOpacity={0.12}
                />
                <Line
                  type="monotone"
                  dataKey="batasBawah"
                  name="Batas Bawah (%)"
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="risiko"
                  name="Prediksi Risiko (%)"
                  stroke="#d97706"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#d97706" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Proyeksi Throughput vs Kapasitas Optimal
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Total tugas selesai per jam dibandingkan kapasitas ideal tanpa gangguan koridor.
            </p>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={horizonData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" />
                <XAxis dataKey="window" tick={{ fontSize: 12, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #cbd5e1",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="throughput"
                  name="Proyeksi Tugas/Jam"
                  fill="#1d4ed8"
                  radius={[5, 5, 0, 0]}
                  barSize={28}
                />
                <Line
                  type="monotone"
                  dataKey="optimal"
                  name="Target Optimal"
                  stroke="#0f172a"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Energy Efficiency & Thermal Scatter */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Konsumsi Energi per Hub (kWh / 100 Tugas)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Perbandingan efisiensi operasional unit skala besar dan skala kecil lintas wilayah.
            </p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={PREDICTIVE_ENERGY_COMPARISON}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #cbd5e1",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="besar" name="Skala Besar (kWh)" fill="#0f172a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="kecil" name="Skala Kecil (kWh)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Korelasi Suhu Motor vs Sisa Baterai
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ukuran titik menggambarkan skor risiko unit secara real-time.
            </p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" />
                <XAxis
                  type="number"
                  dataKey="suhu"
                  name="Suhu Motor"
                  unit="°C"
                  domain={[28, 80]}
                  tick={{ fontSize: 12, fill: "#64748b" }}
                />
                <YAxis
                  type="number"
                  dataKey="baterai"
                  name="Baterai"
                  unit="%"
                  domain={[0, 100]}
                  tick={{ fontSize: 12, fill: "#64748b" }}
                />
                <ZAxis type="number" dataKey="risiko" range={[60, 320]} name="Skor Risiko" />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #cbd5e1",
                    fontSize: "12px",
                  }}
                />
                <Scatter name="Skala Besar" data={scatterLarge} fill="#1d4ed8" fillOpacity={0.78} />
                <Scatter name="Skala Kecil" data={scatterSmall} fill="#16a34a" fillOpacity={0.78} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Zone balancing matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Matriks Kepadatan & Rekomendasi Penyeimbangan Zona
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3">Zona</th>
                <th className="px-5 py-3 text-right">Unit Beroperasi</th>
                <th className="px-5 py-3 text-right">Kepadatan</th>
                <th className="px-5 py-3">Status Aliran</th>
                <th className="px-5 py-3">Rekomendasi Prediktif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {zones.map((zone) => {
                const count = robots.filter((r) => r.zoneId === zone.id).length;
                const high = zone.congestionLevel >= 65;
                const med = zone.congestionLevel >= 45 && !high;
                return (
                  <tr key={zone.id}>
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {zone.name}{" "}
                      <span className="font-mono text-xs text-slate-400 ml-1">
                        {zone.id}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {count}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {zone.congestionLevel}%
                    </td>
                    <td className="px-5 py-3 text-xs font-medium">
                      <span
                        className={
                          high
                            ? "text-red-700 dark:text-red-400"
                            : med
                              ? "text-amber-700 dark:text-amber-400"
                              : "text-emerald-700 dark:text-emerald-400"
                        }
                      >
                        {high ? "Padat Kritis" : med ? "Waspada" : "Lancar"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {high
                        ? "Alihkan rute unit skala kecil ke jalur paralel Z-D."
                        : med
                          ? "Atur jeda keberangkatan 15 detik antar unit berat."
                          : "Pertahankan distribusi tugas saat ini."}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
