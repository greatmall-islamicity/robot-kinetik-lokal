import type { AudioAlertSettings } from "../types/fleet";

export const DEFAULT_AUDIO_SETTINGS: AudioAlertSettings = {
  enabled: true,
  volume: 65,
  preset: "pulse",
  riskThreshold: 70,
  cooldownSeconds: 12,
  notifyOnCritical: true,
  notifyOnRiskSpike: true,
  customAudioName: null,
  customAudioDataUrl: null,
};

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  return sharedCtx;
}

export function unlockAudioContext(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {
      // Browser autoplay restriction; will unlock on next user gesture
    });
  }
}

function playChime(
  ctx: AudioContext,
  gainLevel: number,
  level: "waspada" | "kritis",
) {
  const now = ctx.currentTime;
  const notes = level === "kritis" ? [659.25, 880, 523.25] : [587.33, 783.99];
  notes.forEach((freq, idx) => {
    const start = now + idx * (level === "kritis" ? 0.16 : 0.2);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainLevel * 0.4), start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.5);
  });
}

function playPulse(
  ctx: AudioContext,
  gainLevel: number,
  level: "waspada" | "kritis",
) {
  const now = ctx.currentTime;
  const beeps = level === "kritis" ? 4 : 2;
  const freq = level === "kritis" ? 920 : 680;
  const interval = level === "kritis" ? 0.14 : 0.18;

  for (let i = 0; i < beeps; i++) {
    const start = now + i * interval;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);
    if (level === "kritis" && i % 2 === 1) {
      osc.frequency.setValueAtTime(freq * 1.18, start);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainLevel * 0.36), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.11);
  }
}

function playSiren(
  ctx: AudioContext,
  gainLevel: number,
  level: "waspada" | "kritis",
) {
  const now = ctx.currentTime;
  const duration = level === "kritis" ? 0.9 : 0.55;
  const cycles = level === "kritis" ? 2 : 1;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sawtooth";

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1600, now);

  osc.frequency.setValueAtTime(480, now);
  for (let i = 0; i < cycles; i++) {
    const base = now + i * (duration / cycles);
    const half = duration / cycles / 2;
    osc.frequency.linearRampToValueAtTime(level === "kritis" ? 980 : 760, base + half);
    osc.frequency.linearRampToValueAtTime(480, base + half * 2);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(Math.max(0.001, gainLevel * 0.24), now + 0.04);
  gain.gain.setValueAtTime(Math.max(0.001, gainLevel * 0.24), now + duration - 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playAlertSound(
  settings: AudioAlertSettings,
  level: "waspada" | "kritis",
  force = false,
): boolean {
  if (!force && !settings.enabled) return false;
  const gainLevel = Math.max(0, Math.min(1, settings.volume / 100));
  if (gainLevel <= 0.001) return false;

  if (settings.preset === "custom" && settings.customAudioDataUrl) {
    try {
      const audio = new Audio(settings.customAudioDataUrl);
      audio.volume = gainLevel;
      void audio.play().catch(() => {
        // Fallback to synthesized pulse if custom audio playback fails
        const ctx = getAudioContext();
        if (ctx) {
          if (ctx.state === "suspended") void ctx.resume();
          playPulse(ctx, gainLevel, level);
        }
      });
      return true;
    } catch {
      // fall through to synthesized sound
    }
  }

  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {
      // Ignore autoplay error until user interacts
    });
  }

  if (settings.preset === "chime") {
    playChime(ctx, gainLevel, level);
  } else if (settings.preset === "siren") {
    playSiren(ctx, gainLevel, level);
  } else {
    playPulse(ctx, gainLevel, level);
  }
  return true;
}
