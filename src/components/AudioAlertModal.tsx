import { useRef, useState } from "react";
import { Trash2, Upload, Volume2, VolumeX, X } from "lucide-react";
import { playAlertSound, unlockAudioContext } from "../lib/audioAlerts";
import type { AudioAlertPreset, AudioAlertSettings } from "../types/fleet";

interface AudioAlertModalProps {
  open: boolean;
  settings: AudioAlertSettings;
  onChange: (next: AudioAlertSettings) => void;
  onClose: () => void;
}

const PRESET_OPTIONS: Array<{
  id: AudioAlertPreset;
  label: string;
  desc: string;
}> = [
  {
    id: "chime",
    label: "Nada Pengingat Halus",
    desc: "Denting dua nada jernih untuk peringatan ruang kendali yang tenang.",
  },
  {
    id: "pulse",
    label: "Pulsa Radar Industri",
    desc: "Bip berirama tegas yang mudah dikenali saat memantau banyak layar.",
  },
  {
    id: "siren",
    label: "Sirine Anomali Kritis",
    desc: "Sapuan frekuensi naik-turun khusus kondisi darurat atau suhu tinggi.",
  },
  {
    id: "custom",
    label: "Berkas Audio Kustom",
    desc: "Gunakan rekaman suara atau nada peringatan MP3 / WAV / OGG milik Anda.",
  },
];

const MAX_UPLOAD_BYTES = 1.5 * 1024 * 1024; // 1.5 MB so it stores cleanly in localStorage

export function AudioAlertModal({
  open,
  settings,
  onChange,
  onClose,
}: AudioAlertModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  if (!open) return null;

  function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    if (!file.type.startsWith("audio/")) {
      setUploadError("Pilih berkas audio yang valid (MP3, WAV, atau OGG).");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError("Ukuran berkas melebihi 1,5 MB. Gunakan klip peringatan singkat.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : null;
      if (!result) {
        setUploadError("Gagal membaca berkas audio.");
        return;
      }
      onChange({
        ...settings,
        preset: "custom",
        customAudioName: file.name,
        customAudioDataUrl: result,
      });
    };
    reader.onerror = () => setUploadError("Gagal memuat berkas audio.");
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function handleTest(level: "waspada" | "kritis") {
    unlockAudioContext();
    playAlertSound(settings, level, true);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-label="Pengaturan Peringatan Audio Kustom"
        className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Peringatan Audio Kustom
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Atur nada suara saat terdeteksi anomali kritis atau lonjakan risiko unit.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan audio"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Master enable + volume */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {settings.enabled ? (
                  <Volume2 className="h-5 w-5 text-blue-700 dark:text-blue-400 shrink-0" />
                ) : (
                  <VolumeX className="h-5 w-5 text-slate-400 shrink-0" />
                )}
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Aktifkan Efek Suara Peringatan
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Berbunyi otomatis ketika kondisi anomali terdeteksi saat telemetri berjalan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.enabled}
                onClick={() => {
                  unlockAudioContext();
                  onChange({ ...settings, enabled: !settings.enabled });
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  settings.enabled
                    ? "bg-blue-700 dark:bg-blue-600"
                    : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    settings.enabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label
                  htmlFor="audio-volume-slider"
                  className="font-medium text-slate-700 dark:text-slate-300"
                >
                  Volume Peringatan
                </label>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                  {settings.volume}%
                </span>
              </div>
              <input
                id="audio-volume-slider"
                type="range"
                min={0}
                max={100}
                value={settings.volume}
                onChange={(e) =>
                  onChange({ ...settings, volume: Number(e.target.value) })
                }
                className="w-full accent-blue-700 dark:accent-blue-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Preset selector */}
          <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-5">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Profil Suara Peringatan
            </p>
            <div className="grid grid-cols-1 gap-2">
              {PRESET_OPTIONS.map((opt) => {
                const selected = settings.preset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      unlockAudioContext();
                      const next = { ...settings, preset: opt.id };
                      onChange(next);
                      if (opt.id !== "custom" || settings.customAudioDataUrl) {
                        playAlertSound(next, "waspada", true);
                      }
                    }}
                    className={`w-full text-left rounded-lg border px-4 py-3 transition-colors ${
                      selected
                        ? "border-blue-600 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30"
                        : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {opt.label}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Custom file upload */}
            <div className="pt-2 space-y-2">
              <input
                ref={fileRef}
                type="file"
                accept="audio/*"
                onChange={handleUpload}
                className="hidden"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-3.5 py-2.5">
                <span className="text-xs text-slate-600 dark:text-slate-300 truncate max-w-[240px]">
                  {settings.customAudioName
                    ? `Berkas: ${settings.customAudioName}`
                    : "Belum ada berkas audio kustom (maks. 1,5 MB)"}
                </span>
                <div className="flex items-center gap-2">
                  {settings.customAudioDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...settings,
                          preset: settings.preset === "custom" ? "pulse" : settings.preset,
                          customAudioName: null,
                          customAudioDataUrl: null,
                        })
                      }
                      aria-label="Hapus berkas audio kustom"
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Unggah Audio
                  </button>
                </div>
              </div>
              {uploadError && (
                <p className="text-xs text-red-700 dark:text-red-400">
                  {uploadError}
                </p>
              )}
            </div>
          </div>

          {/* Trigger thresholds */}
          <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-5">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Aturan Pemicu Otomatis
            </p>

            <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.notifyOnCritical}
                  onChange={(e) =>
                    onChange({ ...settings, notifyOnCritical: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 accent-blue-700"
                />
                <span>Bunyikan saat unit memasuki status terkendala (anomali kritis)</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.notifyOnRiskSpike}
                  onChange={(e) =>
                    onChange({ ...settings, notifyOnRiskSpike: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 accent-blue-700"
                />
                <span>Bunyikan saat lonjakan risiko (+12 poin atau melewati ambang batas)</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label htmlFor="risk-threshold-slider" className="text-slate-600 dark:text-slate-400">
                    Ambang Skor Risiko
                  </label>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    {settings.riskThreshold}/100
                  </span>
                </div>
                <input
                  id="risk-threshold-slider"
                  type="range"
                  min={45}
                  max={95}
                  value={settings.riskThreshold}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      riskThreshold: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label htmlFor="cooldown-slider" className="text-slate-600 dark:text-slate-400">
                    Jeda Antar Peringatan
                  </label>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    {settings.cooldownSeconds} dtk
                  </span>
                </div>
                <input
                  id="cooldown-slider"
                  type="range"
                  min={5}
                  max={60}
                  step={1}
                  value={settings.cooldownSeconds}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      cooldownSeconds: Number(e.target.value),
                    })
                  }
                  className="w-full accent-blue-700 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Test buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 pt-5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleTest("waspada")}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Uji Waspada
              </button>
              <button
                type="button"
                onClick={() => handleTest("kritis")}
                className="rounded-lg bg-red-600 hover:bg-red-700 px-3 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap"
              >
                Uji Kritis
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap"
            >
              Selesai
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
