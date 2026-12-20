import { useEffect, useRef, useState } from "react";
import {
  Check,
  Loader2,
  Mic,
  MicOff,
  Play,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { MEDIA_ASSETS } from "../lib/fleetData";
import type {
  AssistantAction,
  AssistantMessage,
  AssistantMood,
} from "../types/fleet";

interface VirtualAssistantRobotProps {
  open: boolean;
  onToggleOpen: (next: boolean) => void;
  messages: AssistantMessage[];
  loading: boolean;
  error: string | null;
  activeAlertCount: number;
  onSendMessage: (text: string) => void;
  onExecuteAction: (messageId: string, actionIndex: number, action: AssistantAction) => void;
  onClearHistory: () => void;
}

const QUICK_COMMANDS = [
  "Ringkas status armada saat ini",
  "Unit mana yang paling berisiko?",
  "Mitigasi semua gangguan aktif",
  "Buka halaman analitik prediktif",
];

function getMoodLabel(mood: AssistantMood): string {
  switch (mood) {
    case "waspada":
      return "Memantau anomali";
    case "fokus":
      return "Menganalisis data";
    case "siaga":
      return "Siaga perintah";
    default:
      return "Kondisi normal";
  }
}

function getMoodColor(mood: AssistantMood): string {
  switch (mood) {
    case "waspada":
      return "text-amber-700 dark:text-amber-400";
    case "fokus":
      return "text-blue-700 dark:text-blue-400";
    default:
      return "text-emerald-700 dark:text-emerald-400";
  }
}

export function VirtualAssistantRobot({
  open,
  onToggleOpen,
  messages,
  loading,
  error,
  activeAlertCount,
  onSendMessage,
  onExecuteAction,
  onClearHistory,
}: VirtualAssistantRobotProps) {
  const [input, setInput] = useState("");
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const lastSpokenIdRef = useRef<string | null>(null);

  const latestMood: AssistantMood = loading
    ? "fokus"
    : [...messages].reverse().find((m) => m.role === "assistant")?.mood ||
      (activeAlertCount > 0 ? "waspada" : "nominal");

  useEffect(() => {
    const win = window as any;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    setSpeechSupported(Boolean(SpeechRec));
  }, []);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, open]);

  // Speak latest assistant reply when voice output is enabled
  useEffect(() => {
    if (!voiceEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const lastMsg = messages[messages.length - 1];
    if (
      lastMsg &&
      lastMsg.role === "assistant" &&
      lastMsg.id !== lastSpokenIdRef.current
    ) {
      lastSpokenIdRef.current = lastMsg.id;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(lastMsg.text);
      utter.lang = "id-ID";
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    }
  }, [messages, voiceEnabled]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function handleToggleVoiceInput() {
    const win = window as any;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = "id-ID";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => setListening(true);
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      rec.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          onSendMessage(transcript);
        }
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading) return;
    onSendMessage(input.trim());
    setInput("");
  }

  const avatarEl = avatarFailed ? (
    <div className="h-full w-full flex items-center justify-center bg-slate-200 dark:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
      KC
    </div>
  ) : (
    <img
      src={MEDIA_ASSETS.assistantAvatar}
      alt="Asisten Robot Kinetika Cloud"
      referrerPolicy="no-referrer"
      onError={() => setAvatarFailed(true)}
      className="h-full w-full object-cover"
    />
  );

  return (
    <>
      {/* Floating launcher when closed */}
      {!open && (
        <button
          type="button"
          onClick={() => onToggleOpen(true)}
          aria-label="Buka Virtual Assistant Robot Kinetika Cloud"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-1.5 pr-4 py-1.5 shadow-lg hover:shadow-xl hover:border-blue-600/40 dark:hover:border-blue-400/40 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <span className="h-10 w-10 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0">
            {avatarEl}
          </span>
          <span className="text-left">
            <span className="block font-display text-sm font-semibold text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap">
              Asisten Robot
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-tight whitespace-nowrap">
              {activeAlertCount > 0
                ? `${activeAlertCount} peringatan aktif`
                : "Siap membantu"}
            </span>
          </span>
        </button>
      )}

      {/* Docked Virtual Assistant panel */}
      {open && (
        <div
          role="dialog"
          aria-label="Virtual Assistant Robot Kinetika Cloud"
          className="fixed bottom-4 right-4 z-50 flex flex-col w-[calc(100vw-2rem)] sm:w-[400px] h-[min(620px,calc(100vh-5.5rem))] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800">
                {avatarEl}
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  Asisten Robot Kinetika
                </h2>
                <p className={`text-[11px] font-medium ${getMoodColor(latestMood)}`}>
                  {getMoodLabel(latestMood)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (voiceEnabled && typeof window !== "undefined" && "speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                  }
                  setVoiceEnabled((v) => !v);
                }}
                aria-label={voiceEnabled ? "Nonaktifkan suara asisten" : "Aktifkan suara asisten"}
                title={voiceEnabled ? "Suara aktif" : "Suara nonaktif"}
                className={`rounded-lg p-1.5 transition-colors ${
                  voiceEnabled
                    ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400"
                    : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                }`}
              >
                {voiceEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  aria-label="Hapus riwayat percakapan"
                  title="Hapus riwayat"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleOpen(false)}
                aria-label="Tutup asisten robot"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Conversation body */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.length === 0 ? (
              <div className="space-y-4 pt-2">
                <div className="text-center space-y-2">
                  <div className="mx-auto h-20 w-20 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                    {avatarEl}
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Halo, saya Asisten Robot Kinetika
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 max-w-[300px] mx-auto">
                    Tanyakan kondisi armada, analisis gangguan, atau beri perintah langsung seperti mengalihkan rute, mengisi daya unit, maupun membuka halaman dasbor.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Perintah cepat
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {QUICK_COMMANDS.map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        disabled={loading}
                        onClick={() => onSendMessage(cmd)}
                        className="text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        {cmd}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-end" : "items-start"
                  } gap-1.5`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === "user"
                        ? "bg-blue-700 text-white"
                        : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                    }`}
                  >
                    <p>{msg.text}</p>
                    <p
                      className={`mt-1 text-[10px] font-mono tabular-nums ${
                        msg.role === "user" ? "text-blue-100" : "text-slate-400"
                      }`}
                    >
                      {msg.timestamp}
                    </p>
                  </div>

                  {msg.role === "assistant" &&
                    msg.actions &&
                    msg.actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 max-w-[92%]">
                        {msg.actions.map((act, idx) => (
                          <button
                            key={`${msg.id}-act-${idx}`}
                            type="button"
                            disabled={act.executed}
                            onClick={() => onExecuteAction(msg.id, idx, act)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                              act.executed
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-400 cursor-default"
                                : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                            }`}
                          >
                            {act.executed ? (
                              <Check className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <Play className="h-3 w-3 shrink-0" />
                            )}
                            {act.label}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              ))
            )}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                Memproses perintah & membaca telemetri armada...
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Input composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-200 dark:border-slate-800 p-3 flex items-center gap-2 bg-white dark:bg-slate-900"
          >
            {speechSupported && (
              <button
                type="button"
                onClick={handleToggleVoiceInput}
                aria-label={listening ? "Hentikan input suara" : "Mulai perintah suara"}
                title={listening ? "Mendengarkan..." : "Perintah suara (Bahasa Indonesia)"}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 ${
                  listening
                    ? "border-red-400 bg-red-50 text-red-700 dark:border-red-500/50 dark:bg-red-950/40 dark:text-red-300"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                {listening ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
            )}

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                listening ? "Mendengarkan suara Anda..." : "Beri perintah atau tanya sesuatu..."
              }
              className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Kirim ke asisten robot"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white shrink-0 transition-colors"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
