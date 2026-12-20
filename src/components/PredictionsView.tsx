import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Loader2,
  Radio,
  RefreshCw,
  Send,
  TrafficCone,
  Volume2,
  VolumeX,
} from "lucide-react";
import { getSeverityTextColor } from "../lib/fleetEngine";
import type {
  AiAnalysisResponse,
  AuditLogEntry,
  ChatMessage,
  DisruptionPrediction,
} from "../types/fleet";

interface PredictionsViewProps {
  predictions: DisruptionPrediction[];
  aiAnalysis: AiAnalysisResponse | null;
  aiLoading: boolean;
  aiError: string | null;
  onRunAiAnalysis: () => void;
  onApplyMitigation: (prediction: DisruptionPrediction) => void;
  onInjectFault: (fault: "congestion" | "overheat" | "lidar") => void;
  auditLogs: AuditLogEntry[];
  chatMessages: ChatMessage[];
  chatLoading: boolean;
  chatError: string | null;
  onAskAi: (question: string) => void;
  audioEnabled: boolean;
  onOpenAudioSettings: () => void;
}

const SUGGESTED_QUESTIONS = [
  "Unit mana yang paling mendesak untuk dialihkan ke pengisian daya?",
  "Bagaimana cara menurunkan kepadatan di koridor utama tanpa mengorbankan SLA?",
  "Ringkas perbandingan kesehatan armada skala besar dan skala kecil saat ini.",
];

export function PredictionsView({
  predictions,
  aiAnalysis,
  aiLoading,
  aiError,
  onRunAiAnalysis,
  onApplyMitigation,
  onInjectFault,
  auditLogs,
  chatMessages,
  chatLoading,
  chatError,
  onAskAi,
  audioEnabled,
  onOpenAudioSettings,
}: PredictionsViewProps) {
  const [question, setQuestion] = useState("");

  function handleSubmitQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || chatLoading) return;
    onAskAi(question.trim());
    setQuestion("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Prediksi Gangguan Mandiri
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Analisis telemetri armada secara langsung dengan rekomendasi mitigasi otomatis yang dapat dieksekusi sekali klik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenAudioSettings}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            {audioEnabled ? (
              <Volume2 className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400 shrink-0" />
            )}
            Audio Peringatan
          </button>

          <button
            type="button"
            onClick={onRunAiAnalysis}
            disabled={aiLoading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 px-4 py-2.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            {aiLoading ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            ) : (
              <RefreshCw className="h-4 w-4 shrink-0" />
            )}
            {aiLoading ? "Menganalisis Armada..." : "Jalankan Analisis AI"}
          </button>
        </div>
      </div>

      {/* Fault scenario simulator strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-3.5">
        <div>
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Uji Skenario Gangguan
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Simulasikan anomali lapangan untuk menguji deteksi dini dan analisis mitigasi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onInjectFault("congestion")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <TrafficCone className="h-3.5 w-3.5 text-amber-600 shrink-0" />
            Simulasi Kemacetan
          </button>
          <button
            type="button"
            onClick={() => onInjectFault("overheat")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Flame className="h-3.5 w-3.5 text-red-600 shrink-0" />
            Simulasi Panas Berlebih
          </button>
          <button
            type="button"
            onClick={() => onInjectFault("lidar")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Radio className="h-3.5 w-3.5 text-blue-600 shrink-0" />
            Simulasi Degradasi LiDAR
          </button>
        </div>
      </div>

      {aiError && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 px-5 py-4 text-sm text-red-800 dark:text-red-300 flex items-start gap-3">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Analisis AI tidak dapat diselesaikan</p>
            <p className="text-xs mt-0.5">{aiError}</p>
          </div>
        </div>
      )}

      {aiAnalysis && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ringkasan Analisis AI · Diperbarui{" "}
              <span className="font-mono tabular-nums">
                {new Date(aiAnalysis.generatedAt).toLocaleTimeString("id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </span>{" "}
              · Risiko Keseluruhan:{" "}
              <span className="font-semibold text-slate-900 dark:text-slate-100 capitalize">
                {aiAnalysis.overallRiskLevel}
              </span>
            </p>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              {aiAnalysis.executiveSummary}
            </p>
          </div>
          <div className="shrink-0 text-left md:text-right border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 pt-3 md:pt-0 md:pl-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Potensi Downtime Dicegah
            </p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {aiAnalysis.estimatedDowntimeMinutesSaved} mnt
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left column: Prediction list + audit log */}
        <div className="xl:col-span-7 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Daftar Prediksi Aktif ({predictions.length})
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Diurutkan berdasarkan urgensi
              </span>
            </div>

            {predictions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="h-7 w-7 mx-auto text-emerald-600 mb-2" />
                Seluruh armada beroperasi dalam batas aman tanpa indikasi gangguan kritis.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {predictions.map((pred) => (
                  <article key={pred.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span
                            className={`font-semibold capitalize ${getSeverityTextColor(
                              pred.severity,
                            )}`}
                          >
                            {pred.severity}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{pred.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{pred.affectedHub}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {pred.probability}% peluang · ETA {pred.etaMinutes} mnt
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          {pred.title}
                        </h3>
                      </div>

                      <button
                        type="button"
                        disabled={pred.applied}
                        onClick={() => onApplyMitigation(pred)}
                        className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          pred.applied
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 cursor-default"
                            : "bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white"
                        }`}
                      >
                        {pred.applied ? "Mitigasi Diterapkan" : "Terapkan Mitigasi"}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed pt-1">
                      <div>
                        <p className="font-medium text-slate-700 dark:text-slate-300">
                          Analisis Akar Penyebab
                        </p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                          {pred.rootCause}
                        </p>
                      </div>
                      <div>
                        <p className="font-medium text-slate-700 dark:text-slate-300">
                          Rekomendasi Tindakan Otomatis
                        </p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                          {pred.autonomousAction}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
                      <span>
                        Unit terdampak:{" "}
                        <span className="font-mono text-slate-700 dark:text-slate-300">
                          {pred.targetUnitIds.length > 0
                            ? pred.targetUnitIds.join(", ")
                            : "Semua unit zona " + pred.affectedZone}
                        </span>
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                        {pred.expectedImpact}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Riwayat Mitigasi & Tindakan
              </h2>
            </div>
            {auditLogs.length === 0 ? (
              <p className="p-5 text-sm text-slate-500 dark:text-slate-400">
                Belum ada tindakan mitigasi yang tercatat pada sesi ini.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                  >
                    <div>
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {log.action}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 ml-2">
                        · {log.result}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
                      {log.timestamp} · {log.actor}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column: AI Operations Advisor */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[560px]">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Konsultan Operasi AI
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tanyakan strategi rute, efisiensi energi, atau prioritas pemeliharaan berbasis telemetri langsung.
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {chatMessages.length === 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pertanyaan cepat untuk memulai analisis:
                </p>
                <div className="space-y-2">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onAskAi(q)}
                      disabled={chatLoading}
                      className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === "user"
                        ? "bg-blue-700 text-white"
                        : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                    }`}
                  >
                    <p>{msg.text}</p>
                    <p
                      className={`mt-1 text-[11px] font-mono tabular-nums ${
                        msg.role === "user"
                          ? "text-blue-100"
                          : "text-slate-400"
                      }`}
                    >
                      {msg.timestamp}
                    </p>
                  </div>
                </div>
              ))
            )}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Menyusun rekomendasi berdasarkan telemetri terbaru...
              </div>
            )}
            {chatError && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                {chatError}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmitQuestion}
            className="border-t border-slate-200 dark:border-slate-800 p-3 flex items-center gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Tulis pertanyaan tentang kondisi armada..."
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={chatLoading || !question.trim()}
              aria-label="Kirim pertanyaan"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white shrink-0 transition-colors"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
