import { useEffect, useMemo, useState } from "react";
import {
  CheckSquare,
  Download,
  MessageSquare,
  Square,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HubNode, MissionItem, RobotUnit } from "../types/fleet";

interface SdgsViewProps {
  robots: RobotUnit[];
  hubs: HubNode[];
  missions: MissionItem[];
  onConsultSdgs: (prompt: string) => void;
}

type HorizonKey = "minggu" | "bulan" | "tahun";

const HORIZON_MULTIPLIER: Record<HorizonKey, number> = {
  minggu: 1,
  bulan: 4.3,
  tahun: 52,
};

const HORIZON_LABELS: Record<HorizonKey, string> = {
  minggu: "Mingguan",
  bulan: "Bulanan",
  tahun: "Tahunan",
};

const STORAGE_KEY_SDG_CHECKS = "kinetika_sdg_checklist_v1";

const SDG_COMMITMENTS = [
  {
    id: "offpeak-charge",
    sdg: "SDG 7",
    title: "Penjadwalan pengisian daya di luar jam beban puncak",
    desc: "Mengalihkan pengisian armada skala besar ke tarif energi stabil guna menekan beban jaringan listrik.",
  },
  {
    id: "edge-route-opt",
    sdg: "SDG 13",
    title: "Optimasi rute dinamis untuk menekan konsumsi kWh",
    desc: "Mengurangi jarak tempuh berlebih dan antrean koridor melalui prediksi kepadatan real-time.",
  },
  {
    id: "spot-spray",
    sdg: "SDG 2",
    title: "Penyemprotan titik berbasis AI pada unit agritech",
    desc: "Hanya menyemprot daun terindikasi hama sehingga penggunaan pestisida dan air irigasi turun drastis.",
  },
  {
    id: "battery-swap",
    sdg: "SDG 12",
    title: "Perawatan prediktif & daur ulang baterai LiFePO4 modular",
    desc: "Memperpanjang siklus hidup sel baterai lewat kendali suhu motor dan sistem tukar cepat.",
  },
  {
    id: "umkm-safety",
    sdg: "SDG 8",
    title: "Standar keselamatan E-Stop & sapaan kolaboratif UMKM",
    desc: "Memastikan interaksi manusia-robot yang aman, ramah, dan membantu produktivitas pekerja lokal.",
  },
  {
    id: "local-supply",
    sdg: "SDG 9",
    title: "Prioritas komponen modular & suku cadang pasar lokal",
    desc: "Menekan ketergantungan impor serta mempercepat adopsi riset kampus-industri dalam negeri.",
  },
];

export function SdgsView({
  robots,
  hubs,
  missions,
  onConsultSdgs,
}: SdgsViewProps) {
  const [horizon, setHorizon] = useState<HorizonKey>("bulan");
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SDG_CHECKS);
      return raw
        ? (JSON.parse(raw) as string[])
        : ["offpeak-charge", "edge-route-opt", "umkm-safety"];
    } catch {
      return ["offpeak-charge", "edge-route-opt", "umkm-safety"];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SDG_CHECKS, JSON.stringify(checkedIds));
    } catch {
      // ignore
    }
  }, [checkedIds]);

  const factor = HORIZON_MULTIPLIER[horizon];

  const metrics = useMemo(() => {
    const largeUnits = robots.filter((r) => r.scale === "besar");
    const smallUnits = robots.filter((r) => r.scale === "kecil");
    const agritechUnits = robots.filter((r) => r.type === "Rover Agritech");
    const umkmUnits = robots.filter(
      (r) => r.type === "Table Runner UMKM" || r.type === "Robot Barista Kios",
    );

    const completedMissions = missions.filter((m) => m.status === "selesai").length;
    const avgBattery =
      robots.reduce((acc, r) => acc + r.battery, 0) / Math.max(1, robots.length);

    // Conservative live baseline calculations scaled by selected horizon
    const weeklyCo2SavedKg =
      largeUnits.length * 46 +
      smallUnits.length * 14 +
      agritechUnits.length * 19 +
      completedMissions * 2.5;
    const co2SavedKg = Math.round(weeklyCo2SavedKg * factor);

    const weeklyKwhSaved =
      largeUnits.length * 18 +
      smallUnits.length * 7 +
      (avgBattery > 60 ? 12 : 4);
    const kwhSaved = Math.round(weeklyKwhSaved * factor);

    const weeklyLaborHours =
      largeUnits.length * 22 + smallUnits.length * 11 + umkmUnits.length * 16;
    const laborHours = Math.round(weeklyLaborHours * factor);

    const sprayWaterReductionPct = Math.min(
      68,
      28 + agritechUnits.length * 14 + (checkedIds.includes("spot-spray") ? 8 : 0),
    );

    const treeEquivalent = Math.max(1, Math.round(co2SavedKg / 21));

    const hubEmissionsData = hubs.map((hub) => {
      const units = robots.filter((r) => r.hubId === hub.id);
      const large = units.filter((u) => u.scale === "besar").length;
      const small = units.filter((u) => u.scale === "kecil").length;
      const conventional = Math.round((large * 78 + small * 26 + 35) * (factor / 4.3));
      const electricCloud = Math.round(conventional * 0.34);
      return {
        hub: hub.name.replace("Mega Gudang ", "").replace("Terminal ", "").replace("Dark Store ", "").replace("Hub Mikro ", "").replace("Depo ", ""),
        konvensional: conventional,
        kinetika: electricCloud,
      };
    });

    const sixMonthTrend = [
      { bulan: "Bln 1", energi: 100, co2Dicegah: Math.round(weeklyCo2SavedKg * 2.8) },
      { bulan: "Bln 2", energi: 94, co2Dicegah: Math.round(weeklyCo2SavedKg * 3.2) },
      { bulan: "Bln 3", energi: 89, co2Dicegah: Math.round(weeklyCo2SavedKg * 3.6) },
      { bulan: "Bln 4", energi: 84, co2Dicegah: Math.round(weeklyCo2SavedKg * 4.0) },
      { bulan: "Bln 5", energi: 81, co2Dicegah: Math.round(weeklyCo2SavedKg * 4.25) },
      { bulan: "Bln 6", energi: 77, co2Dicegah: Math.round(weeklyCo2SavedKg * 4.6) },
    ];

    return {
      largeCount: largeUnits.length,
      smallCount: smallUnits.length,
      agritechCount: agritechUnits.length,
      umkmCount: umkmUnits.length,
      co2SavedKg,
      kwhSaved,
      laborHours,
      sprayWaterReductionPct,
      treeEquivalent,
      hubEmissionsData,
      sixMonthTrend,
    };
  }, [robots, hubs, missions, factor, checkedIds]);

  const sdgCards = [
    {
      number: "02",
      title: "Tanpa Kelaparan",
      accent: "bg-amber-600",
      metric: `−${metrics.sprayWaterReductionPct}%`,
      metricLabel: "estimasi hemat air & pestisida",
      contribution:
        metrics.agritechCount > 0
          ? `${metrics.agritechCount} unit Rover Agritech aktif memindai daun sakit dan mendukung penyemprotan titik presisi.`
          : "Siap menerima unit Rover Agritech dari menu Konsep Robot Lokal untuk pemantauan hama & irigasi mikro.",
    },
    {
      number: "07",
      title: "Energi Bersih & Terjangkau",
      accent: "bg-yellow-500",
      metric: `${metrics.kwhSaved.toLocaleString("id-ID")} kWh`,
      metricLabel: `energi dihemat (${HORIZON_LABELS[horizon].toLowerCase()})`,
      contribution:
        "100% armada beroperasi elektrik dengan penjadwalan pengisian cepat terkontrol serta dukungan baterai tukar cepat.",
    },
    {
      number: "08",
      title: "Pekerjaan Layak & Ekonomi",
      accent: "bg-rose-700",
      metric: `${metrics.laborHours.toLocaleString("id-ID")} jam`,
      metricLabel: "waktu beban berulang dihemat",
      contribution:
        metrics.umkmCount > 0
          ? `${metrics.umkmCount} unit kolaboratif UMKM (Barista / Table Runner) membantu staf lokal fokus pada layanan bernilai tambah.`
          : "Mengambil alih angkut beban berat berulang sekaligus mendukung skenario robot pendamping UMKM lokal.",
    },
    {
      number: "09",
      title: "Industri, Inovasi & Infrastruktur",
      accent: "bg-orange-600",
      metric: `${robots.length} unit`,
      metricLabel: "terhubung cloud & edge AI",
      contribution:
        "Menggabungkan pemrosesan lokal (edge AI) dengan optimasi cloud dan perakitan modular berbasis komponen pasar lokal.",
    },
    {
      number: "12",
      title: "Konsumsi & Produksi Bertanggung Jawab",
      accent: "bg-amber-700",
      metric: "98%+",
      metricLabel: "target keandalan termal baterai",
      contribution:
        "Prediksi gangguan dini mencegah kerusakan motor & sel baterai prematur sekaligus menekan limbah rantai dingin.",
    },
    {
      number: "13",
      title: "Penanganan Perubahan Iklim",
      accent: "bg-emerald-700",
      metric: `${metrics.co2SavedKg.toLocaleString("id-ID")} kg`,
      metricLabel: `emisi CO₂e dicegah (${HORIZON_LABELS[horizon].toLowerCase()})`,
      contribution: `Setara penyerapan sekitar ${metrics.treeEquivalent} pohon dewasa dibandingkan forklift BBM dan kurir bensin konvensional.`,
    },
  ];

  function toggleCommit(id: string) {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleExportCsv() {
    const rows = [
      ["Indikator", "Nilai", "Periode", "Catatan"],
      ["Emisi CO2e Dicegah (kg)", metrics.co2SavedKg, HORIZON_LABELS[horizon], `Setara ${metrics.treeEquivalent} pohon`],
      ["Energi Dihemat (kWh)", metrics.kwhSaved, HORIZON_LABELS[horizon], "Efisiensi rute & pengisian pintar"],
      ["Pengurangan Air & Pestisida (%)", metrics.sprayWaterReductionPct, "Aktif", `${metrics.agritechCount} unit Rover Agritech`],
      ["Jam Kerja Berulang Dihemat", metrics.laborHours, HORIZON_LABELS[horizon], `${metrics.umkmCount} unit UMKM aktif`],
      ["Total Unit Armada", robots.length, "Real-time", `${metrics.largeCount} skala besar, ${metrics.smallCount} skala kecil`],
      ["Komitmen SDGs Terpenuhi", `${checkedIds.length}/${SDG_COMMITMENTS.length}`, "Real-time", "Daftar periksa operasional"],
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-sdgs-kinetika-${horizon}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handleAskSummary() {
    onConsultSdgs(
      `Susun ringkasan dampak SDGs / TPB Indonesia untuk armada Kinetika Cloud saat ini (${robots.length} unit: ${metrics.largeCount} skala besar, ${metrics.smallCount} skala kecil, ${metrics.agritechCount} Rover Agritech, ${metrics.umkmCount} unit UMKM). Proyeksi ${HORIZON_LABELS[horizon].toLowerCase()}: ${metrics.co2SavedKg} kg CO2e dicegah, ${metrics.kwhSaved} kWh dihemat, ${metrics.laborHours} jam beban berulang dihemat, dan ${checkedIds.length}/${SDG_COMMITMENTS.length} komitmen aktif. Berikan 3 langkah prioritas berikutnya.`,
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Dampak SDGs & Keberlanjutan
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Pemetaan langsung kontribusi armada robot Kinetika Cloud terhadap Tujuan Pembangunan Berkelanjutan (SDGs / TPB Indonesia).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {(["minggu", "bulan", "tahun"] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizon(h)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  horizon === h
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {HORIZON_LABELS[h]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            Unduh CSV SDGs
          </button>

          <button
            type="button"
            onClick={handleAskSummary}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 px-3.5 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0" />
            Susun Narasi AI
          </button>
        </div>
      </div>

      {/* 4-column Impact Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Emisi CO₂e Dicegah
          </p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {metrics.co2SavedKg.toLocaleString("id-ID")}
            <span className="text-sm font-normal text-slate-400 ml-1">kg</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Setara serapan ±{metrics.treeEquivalent} pohon dewasa
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Penghematan Energi
          </p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.kwhSaved.toLocaleString("id-ID")}
            <span className="text-sm font-normal text-slate-400 ml-1">kWh</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Proyeksi {HORIZON_LABELS[horizon].toLowerCase()}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Hemat Air & Pestisida
          </p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.sprayWaterReductionPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.agritechCount} unit Rover Agritech aktif
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Komitmen Operasional
          </p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {checkedIds.length}
            <span className="text-base font-normal text-slate-400">
              /{SDG_COMMITMENTS.length}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Praktik keberlanjutan diterapkan
          </p>
        </div>
      </div>

      {/* 6 SDG Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {sdgCards.map((card) => (
          <article
            key={card.number}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`h-9 w-9 rounded-lg ${card.accent} text-white font-mono text-sm font-semibold flex items-center justify-center shrink-0 tabular-nums`}
                  >
                    {card.number}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      SDG {Number(card.number)}
                    </p>
                    <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {card.title}
                    </h2>
                  </div>
                </div>
              </div>

              <div className="border-y border-slate-100 dark:border-slate-800 py-3">
                <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {card.metric}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {card.metricLabel}
                </p>
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {card.contribution}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onConsultSdgs(
                  `Bagaimana meningkatkan dampak SDG ${Number(card.number)} (${card.title}) pada armada Kinetika Cloud saat ini? Berikan 3 langkah teknis yang terukur.`,
                )
              }
              className="self-start text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
            >
              Tanya strategi peningkatan →
            </button>
          </article>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Emisi CO₂e: Konvensional vs Kinetika Cloud (kg)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Perbandingan estimasi jejak karbon tiap hub pada periode {HORIZON_LABELS[horizon].toLowerCase()}.
            </p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.hubEmissionsData}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" />
                <XAxis dataKey="hub" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #cbd5e1",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="konvensional"
                  name="Armada BBM (kg CO₂e)"
                  fill="#94a3b8"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="kinetika"
                  name="Kinetika Elektrik (kg CO₂e)"
                  fill="#15803d"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Proyeksi Efisiensi Energi & Reduksi Karbon (6 Bulan)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Indeks konsumsi energi (basis awal = 100) seiring optimasi rute dan perawatan prediktif.
            </p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={metrics.sixMonthTrend}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" />
                <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#64748b" }} domain={[60, 110]} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "#64748b" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #cbd5e1",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  yAxisId="right"
                  dataKey="co2Dicegah"
                  name="CO₂e Dicegah (kg)"
                  fill="#15803d"
                  fillOpacity={0.22}
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="energi"
                  name="Indeks Konsumsi Energi"
                  stroke="#1d4ed8"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#1d4ed8" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Checklist */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Daftar Periksa Komitmen SDGs Operasional
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tandai kebijakan keberlanjutan yang telah berjalan di hub Anda. Status tersimpan otomatis.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
            {checkedIds.length}/{SDG_COMMITMENTS.length} aktif
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-100 dark:divide-slate-800">
          {SDG_COMMITMENTS.map((item) => {
            const active = checkedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleCommit(item.id)}
                className="text-left px-5 py-4 flex items-start gap-3.5 border-b border-slate-100 dark:border-slate-800 md:odd:border-r hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                {active ? (
                  <CheckSquare className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                ) : (
                  <Square className="h-4.5 w-4.5 text-slate-400 mt-0.5 shrink-0" />
                )}
                <div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {item.sdg}
                  </p>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
