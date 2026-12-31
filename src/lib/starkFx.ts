// Lightweight synthesized Web Audio SFX + non-repeating Tony Stark-inspired quotes + FX prefs

export type FxPrefs = {
  sound: boolean;
  animations: boolean;
};

const FX_PREFS_KEY = "switch-goal-fx-prefs-v1";

export function loadFxPrefs(): FxPrefs {
  if (typeof window === "undefined") return { sound: true, animations: true };
  try {
    const raw = window.localStorage.getItem(FX_PREFS_KEY);
    if (!raw) return { sound: true, animations: true };
    const p = JSON.parse(raw) as Partial<FxPrefs>;
    return { sound: p.sound !== false, animations: p.animations !== false };
  } catch {
    return { sound: true, animations: true };
  }
}

export function saveFxPrefs(prefs: FxPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FX_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

const STARK_QUOTES_TASK = [
  "Sometimes you gotta run before you can walk. Good rep.",
  "Clean execution. That's how you out-build the room.",
  "Proof of work, not talk. Keep stacking the suit.",
  "Next problem won't even see you coming.",
  "Sharp mind, cleaner code. Carry that momentum.",
  "Systems online. One less blind spot for interview day.",
  "Build it once, know it cold. That's the advantage.",
  "Not bad. Actually, let's call it Mark-ready.",
  "Small upgrades every evening compound into an offer.",
  "Efficiency is the whole game. Nice finish.",
  "I prefer to solve the hard parts first — respect.",
  "Core stabilized. Ready to run the next protocol.",
];

const STARK_QUOTES_DAY = [
  "All daily protocols verified. You earned the downtime, sir.",
  "Full diagnostic green. Tomorrow's pack stays on optimal power.",
  "Daily quota neutralized ahead of schedule. Solid engineering.",
  "Telemetry confirms 100% completion. The suit is calibrated.",
];

const STARK_QUOTES_WEEK = [
  "A full week in the books. Most people quit before day four.",
  "Phase integrity holding strong. You're officially dangerous now.",
  "Every rep logged, every weakness mapped. Week cleared.",
  "That's what discipline looks like when the lights are off.",
];

const usedTaskIdx: number[] = [];
const usedDayIdx: number[] = [];
const usedWeekIdx: number[] = [];

function pickUnique(pool: string[], used: number[]): string {
  if (used.length >= pool.length) used.length = 0;
  const available = pool.map((_, i) => i).filter((i) => !used.includes(i));
  const choice = available[Math.floor(Math.random() * available.length)] ?? 0;
  used.push(choice);
  return pool[choice];
}

export function getStarkQuote(tier: "task" | "day" | "week"): string {
  if (tier === "week") return pickUnique(STARK_QUOTES_WEEK, usedWeekIdx);
  if (tier === "day") return pickUnique(STARK_QUOTES_DAY, usedDayIdx);
  return pickUnique(STARK_QUOTES_TASK, usedTaskIdx);
}

// Single shared AudioContext lazily created on user gesture
let audioCtx: AudioContext | null = null;
function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = "sine",
  gainPeak = 0.08
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Crisp Arc-Reactor power-up harmonic chirp (~0.28s). */
export function playCelebrationSfx(tier: "task" | "day" | "week"): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (tier === "task") {
    playTone(ctx, 520, 880, 0, 0.16, "triangle", 0.06);
    playTone(ctx, 1040, 1560, 0.07, 0.2, "sine", 0.05);
  } else if (tier === "day") {
    playTone(ctx, 440, 660, 0, 0.16, "triangle", 0.065);
    playTone(ctx, 660, 990, 0.1, 0.2, "sine", 0.06);
    playTone(ctx, 990, 1320, 0.2, 0.3, "sine", 0.05);
  } else {
    // Full week cinematic chord sweep
    playTone(ctx, 220, 440, 0, 0.35, "sawtooth", 0.035);
    playTone(ctx, 440, 880, 0.08, 0.45, "triangle", 0.06);
    playTone(ctx, 660, 1320, 0.18, 0.55, "sine", 0.055);
    playTone(ctx, 880, 1760, 0.28, 0.65, "sine", 0.04);
  }
}
