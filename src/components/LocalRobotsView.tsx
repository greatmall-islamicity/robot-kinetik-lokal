import { useMemo, useState } from "react";
import { ArrowRight, CheckSquare, MessageSquare, Plus, Square } from "lucide-react";
import {
  BEST_PRACTICE_PILLARS,
  INDONESIAN_ROBOT_CONCEPTS,
  type LocalRobotConcept,
} from "../lib/fleetData";

interface LocalRobotsViewProps {
  onDeployConcept: (concept: LocalRobotConcept) => void;
  onConsultConcept: (question: string) => void;
}

type GoalOption = "revenue" | "engagement" | "impact";

export function LocalRobotsView({
  onDeployConcept,
  onConsultConcept,
}: LocalRobotsViewProps) {
  const [goal, setGoal] = useState<GoalOption>("revenue");
  const [selectedRoiId, setSelectedRoiId] = useState<LocalRobotConcept["id"]>("barista");
  const [checkedPillars, setCheckedPillars] = useState<string[]>([
    "modular",
    "edge-fallback",
  ]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const selectedConcept = useMemo(
    () =>
      INDONESIAN_ROBOT_CONCEPTS.find((c) => c.id === selectedRoiId) ||
      INDONESIAN_ROBOT_CONCEPTS[0],
    [selectedRoiId],
  );

  const [capexJuta, setCapexJuta] = useState<number>(selectedConcept.estimatedCapexJuta);
  const [opexJuta, setOpexJuta] = useState<number>(
    selectedConcept.estimatedMonthlyOpexJuta,
  );
  const [dailyValueRibu, setDailyValueRibu] = useState<number>(
    selectedConcept.estimatedDailyValueRibu,
  );

  function handleSelectRoiPreset(concept: LocalRobotConcept) {
    setSelectedRoiId(concept.id);
    setCapexJuta(concept.estimatedCapexJuta);
    setOpexJuta(concept.estimatedMonthlyOpexJuta);
    setDailyValueRibu(concept.estimatedDailyValueRibu);
  }

  function togglePillar(id: string) {
    setCheckedPillars((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  const recommendedConcept =
    INDONESIAN_ROBOT_CONCEPTS.find((c) => c.goalKey === goal) ||
    INDONESIAN_ROBOT_CONCEPTS[0];

  const monthlyRevenueJuta = (dailyValueRibu * 30) / 1000;
  const monthlyNetJuta = monthlyRevenueJuta - opexJuta;
  const breakEvenMonths =
    monthlyNetJuta > 0 ? Math.ceil(capexJuta / monthlyNetJuta) : null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Konsep Robot Cerdas Lokal Indonesia
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Tiga kandidat robot praktis yang memecahkan masalah nyata sehari-hari dengan karakter lokal kuat, mudah dirawat, dan siap diuji langsung di dalam armada Kinetika Cloud.
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-1 self-start lg:self-auto">
          {(
            [
              { id: "revenue", label: "Cepat Balik Modal" },
              { id: "engagement", label: "UMKM & Konten" },
              { id: "impact", label: "Dampak & Riset" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setGoal(opt.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                goal === opt.id
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Recommendation Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-blue-700 dark:text-blue-400 font-medium">
            Rekomendasi Memulai Berdasarkan Tujuan Anda
          </p>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {recommendedConcept.title}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {recommendedConcept.recommendationNote}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onDeployConcept(recommendedConcept)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          <Plus className="h-4 w-4 shrink-0" />
          Uji di Armada Live
        </button>
      </div>

      {/* 3 Concept Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {INDONESIAN_ROBOT_CONCEPTS.map((concept, index) => {
          const isRecommended = concept.id === recommendedConcept.id;
          return (
            <article
              key={concept.id}
              className={`bg-white dark:bg-slate-900 rounded-xl border flex flex-col overflow-hidden transition-colors ${
                isRecommended
                  ? "border-blue-600/60 dark:border-blue-500/60"
                  : "border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                {failedImages[concept.id] ? (
                  <div className="h-full w-full flex items-center justify-center p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    {concept.shortTitle}
                  </div>
                ) : (
                  <img
                    src={concept.imageUrl}
                    alt={concept.title}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [concept.id]: true }))
                    }
                    className="h-full w-full object-cover"
                  />
                )}
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    0{index + 1}. {concept.environment}
                    {isRecommended && (
                      <span className="text-blue-700 dark:text-blue-400 font-medium">
                        {" "}
                        · Direkomendasikan
                      </span>
                    )}
                  </div>

                  <h2 className="font-display text-lg font-semibold leading-snug text-slate-900 dark:text-slate-100">
                    {concept.shortTitle}
                  </h2>

                  <div className="space-y-2.5 text-xs leading-relaxed">
                    <div>
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        Fungsi Utama
                      </p>
                      <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                        {concept.primaryFunction}
                      </p>
                    </div>
                    <div>
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        Kenapa Mudah Viral
                      </p>
                      <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                        {concept.whyViral}
                      </p>
                    </div>
                    <div>
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        Tantangan Teknis
                      </p>
                      <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                        {concept.technicalChallenge}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDeployConcept(concept)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 px-3 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    Uji di Armada
                  </button>
                  <button
                    type="button"
                    onClick={() => onConsultConcept(concept.promptQuestion)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                    Tanya Asisten
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Comparison Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Matriks Perbandingan Teknis & Komponen Lokal
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3">Konsep Robot</th>
                <th className="px-5 py-3">Kemampuan AI di Tepi (Edge)</th>
                <th className="px-5 py-3">Modul Pasar Lokal</th>
                <th className="px-5 py-3 text-right">Estimasi Modal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs leading-relaxed">
              {INDONESIAN_ROBOT_CONCEPTS.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-4 align-top font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {c.shortTitle}
                    <div className="font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                      Muatan {c.payloadKg} kg
                    </div>
                  </td>
                  <td className="px-5 py-4 align-top text-slate-600 dark:text-slate-400 max-w-sm">
                    {c.edgeCapability}
                  </td>
                  <td className="px-5 py-4 align-top text-slate-600 dark:text-slate-400 max-w-sm">
                    {c.localComponents.join(" · ")}
                  </td>
                  <td className="px-5 py-4 align-top text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    Rp {c.estimatedCapexJuta} jt
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-column: Best Practice Pillars Checklist + Quick ROI Estimator */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Rumus Berdaya Terbaik (Daftar Kesiapan Purwarupa)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tandai prinsip yang sudah siap agar robot tidak sekadar gimik.
              </p>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-blue-700 dark:text-blue-400 whitespace-nowrap">
              {checkedPillars.length}/{BEST_PRACTICE_PILLARS.length} siap
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {BEST_PRACTICE_PILLARS.map((pillar) => {
              const checked = checkedPillars.includes(pillar.id);
              return (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => togglePillar(pillar.id)}
                  className="w-full text-left px-5 py-4 flex items-start gap-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  {checked ? (
                    <CheckSquare className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                  ) : (
                    <Square className="h-4.5 w-4.5 text-slate-400 mt-0.5 shrink-0" />
                  )}
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        checked
                          ? "text-slate-900 dark:text-slate-100"
                          : "text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {pillar.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {pillar.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Estimasi Cepat Balik Modal (BEP)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Simulasi kasar kelayakan awal per unit di lapangan.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {INDONESIAN_ROBOT_CONCEPTS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectRoiPreset(c)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedRoiId === c.id
                    ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                {c.shortTitle}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-400">
                  Biaya Perakitan & Modal Unit
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  Rp {capexJuta} juta
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={120}
                value={capexJuta}
                onChange={(e) => setCapexJuta(Number(e.target.value))}
                className="w-full accent-blue-700 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-400">
                  Perawatan & Operasional / Bulan
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  Rp {opexJuta.toFixed(1)} juta
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={15}
                step={0.5}
                value={opexJuta}
                onChange={(e) => setOpexJuta(Number(e.target.value))}
                className="w-full accent-blue-700 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-400">
                  Nilai / Omzet Bersih per Hari
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  Rp {dailyValueRibu} ribu
                </span>
              </div>
              <input
                type="range"
                min={100}
                max={1500}
                step={25}
                value={dailyValueRibu}
                onChange={(e) => setDailyValueRibu(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Estimasi Surplus Bulanan
              </p>
              <p
                className={`font-mono text-lg font-semibold tabular-nums ${
                  monthlyNetJuta > 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-red-700 dark:text-red-400"
                }`}
              >
                Rp {monthlyNetJuta.toFixed(1)} jt/bln
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Perkiraan Balik Modal
              </p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {breakEvenMonths ? `${breakEvenMonths} bln` : "Belum BEP"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onConsultConcept(selectedConcept.promptQuestion)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Rancang detail bersama Asisten Robot
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
