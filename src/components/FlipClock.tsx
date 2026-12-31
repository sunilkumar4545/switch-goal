"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Pause, Play, RotateCcw, Volume2, VolumeX, X } from "lucide-react";

type FlipTheme = "obsidian" | "yellow";

let sharedCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedCtx) sharedCtx = new Ctor();
    if (sharedCtx.state === "suspended") {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

export function playFlipTick() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // Short filtered noise burst mimics a split-flap card snapping down
    const len = Math.floor(ctx.sampleRate * 0.026);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1850, now);
    filter.Q.setValueAtTime(1.5, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.11, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // Subtle wooden/hinge knock
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.022);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.09, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.025);
  } catch {
    // ignore audio failures
  }
}

export function playTimerDoneChime() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.52);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.55);
    });
  } catch {
    // ignore audio failures
  }
}

/** Single mechanical split-flap digit card with 3D top/bottom leaf fold. */
function FlipDigit({ digit, size = "lg" }: { digit: string; size?: "sm" | "md" | "lg" }) {
  const [pair, setPair] = useState({ curr: digit, prev: digit, rev: 0 });

  if (digit !== pair.curr) {
    setPair({ curr: digit, prev: pair.curr, rev: pair.rev + 1 });
  }

  return (
    <span className={`fc-card fc-${size}`} aria-hidden="true">
      {/* Static upper back shows incoming digit */}
      <span className="fc-half fc-top">
        <span className="fc-glyph">{pair.curr}</span>
      </span>

      {/* Static lower back shows outgoing digit until lower leaf unfolds */}
      <span className="fc-half fc-bottom">
        <span className="fc-glyph">{pair.prev}</span>
      </span>

      {/* Animated upper leaf folds down (0 -> -90deg) */}
      {pair.rev > 0 && (
        <span key={`t-${pair.rev}`} className="fc-half fc-top fc-flip-top">
          <span className="fc-glyph">{pair.prev}</span>
        </span>
      )}

      {/* Animated lower leaf unfolds down (90deg -> 0) */}
      {pair.rev > 0 && (
        <span key={`b-${pair.rev}`} className="fc-half fc-bottom fc-flip-bottom">
          <span className="fc-glyph">{pair.curr}</span>
        </span>
      )}

      <span className="fc-hinge fc-hinge-l" />
      <span className="fc-hinge fc-hinge-r" />
      <span className="fc-seam" />
    </span>
  );
}

const PRESETS: { label: string; secs: number }[] = [
  { label: "10s", secs: 10 },
  { label: "5m", secs: 5 * 60 },
  { label: "25m", secs: 25 * 60 },
  { label: "45m", secs: 45 * 60 },
  { label: "60m", secs: 60 * 60 },
  { label: "90m", secs: 90 * 60 },
  { label: "3h", secs: 180 * 60 },
];

function splitTime(totalSecs: number) {
  const safe = Math.max(0, Math.floor(totalSecs));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return {
    showHours: h > 0,
    hh: String(h).padStart(2, "0"),
    mm: String(m).padStart(2, "0"),
    ss: String(s).padStart(2, "0"),
  };
}

interface FlipClockModalProps {
  open: boolean;
  onClose: () => void;
  timerSecs: number;
  timerRunning: boolean;
  onToggleRun: () => void;
  onReset: () => void;
  onApplyTime: (totalSecs: number) => void;
  label?: string;
}

export function FlipClockModal({
  open,
  onClose,
  timerSecs,
  timerRunning,
  onToggleRun,
  onReset,
  onApplyTime,
  label,
}: FlipClockModalProps) {
  const [soundOn, setSoundOn] = useState(true);
  const [theme, setTheme] = useState<FlipTheme>("obsidian");
  const [inH, setInH] = useState("0");
  const [inM, setInM] = useState("45");
  const [inS, setInS] = useState("0");
  const prevSecsRef = useRef<number>(timerSecs);

  // Load saved flip preferences once
  useEffect(() => {
    try {
      const savedSound = window.localStorage.getItem("sg-flip-sound");
      const savedTheme = window.localStorage.getItem("sg-flip-theme");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (savedSound === "0") setSoundOn(false);
      if (savedTheme === "yellow" || savedTheme === "obsidian") setTheme(savedTheme);
    } catch {
      // ignore
    }
  }, []);

  // Play mechanical flip clack on each second tick & chime at 00:00
  useEffect(() => {
    const prev = prevSecsRef.current;
    prevSecsRef.current = timerSecs;
    if (!open || !soundOn) return;
    if (timerSecs !== prev && timerRunning) {
      if (timerSecs === 0) {
        playTimerDoneChime();
      } else {
        playFlipTick();
      }
    }
  }, [timerSecs, timerRunning, open, soundOn]);

  // Escape key closes modal; Space toggles Start/Pause
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (
        e.key === " " &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "BUTTON"
      ) {
        e.preventDefault();
        getAudioCtx();
        onToggleRun();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, onToggleRun]);

  if (!open) return null;

  const { showHours, hh, mm, ss } = splitTime(timerSecs);
  const done = timerSecs === 0;

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    try {
      window.localStorage.setItem("sg-flip-sound", next ? "1" : "0");
    } catch {
      // ignore
    }
    if (next) playFlipTick();
  };

  const handleToggleTheme = () => {
    const next: FlipTheme = theme === "obsidian" ? "yellow" : "obsidian";
    setTheme(next);
    try {
      window.localStorage.setItem("sg-flip-theme", next);
    } catch {
      // ignore
    }
  };

  const handleSetCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const h = Math.max(0, Math.min(23, Number(inH) || 0));
    const m = Math.max(0, Math.min(59, Number(inM) || 0));
    const s = Math.max(0, Math.min(59, Number(inS) || 0));
    const total = h * 3600 + m * 60 + s;
    if (total <= 0) return;
    if (soundOn) playFlipTick();
    onApplyTime(total);
  };

  const handlePreset = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    setInH(String(h));
    setInM(String(m));
    setInS(String(s));
    if (soundOn) playFlipTick();
    onApplyTime(secs);
  };

  return (
    <div
      className={`fc-overlay fc-theme-${theme}`}
      role="dialog"
      aria-modal="true"
      aria-label="Flip Clock Timer"
    >
      {/* Top minimal chrome */}
      <div className="fc-topbar">
        <div className="fc-label mono">
          {label || "FOCUS TIMER"}
          {done && <span className="fc-done-badge">TIME UP</span>}
        </div>
        <div className="fc-topbar-actions">
          <button
            type="button"
            className="fc-icon-btn"
            onClick={handleToggleTheme}
            title={theme === "obsidian" ? "Switch to Classic Yellow" : "Switch to Obsidian Dark"}
          >
            <span className={`fc-swatch ${theme}`} aria-hidden="true" />
            <span>{theme === "obsidian" ? "Yellow" : "Dark"}</span>
          </button>
          <button
            type="button"
            className={`fc-icon-btn${soundOn ? " on" : ""}`}
            onClick={handleToggleSound}
            aria-label={soundOn ? "Mute flip sound" : "Enable flip sound"}
            title={soundOn ? "Flip sound ON" : "Flip sound OFF"}
          >
            {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
          <button
            type="button"
            className="fc-icon-btn"
            onClick={onClose}
            aria-label="Close flip clock"
          >
            <X size={17} />
          </button>
        </div>
      </div>

      {/* Giant center mechanical split-flap cards */}
      <div className="fc-stage">
        <span className="sr-only" aria-live="off">
          {showHours ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`}
        </span>

        <div className={`fc-board${showHours ? " has-hours" : ""}`}>
          {showHours && (
            <>
              <div className="fc-group">
                <div className="fc-pair">
                  <FlipDigit digit={hh[0]} size="lg" />
                  <FlipDigit digit={hh[1]} size="lg" />
                </div>
                <span className="fc-unit mono">HRS</span>
              </div>
              <span className="fc-colon" aria-hidden="true">:</span>
            </>
          )}

          <div className="fc-group">
            <div className="fc-pair">
              <FlipDigit digit={mm[0]} size="lg" />
              <FlipDigit digit={mm[1]} size="lg" />
            </div>
            <span className="fc-unit mono">MIN</span>
          </div>

          <span className="fc-colon" aria-hidden="true">:</span>

          <div className="fc-group">
            <div className="fc-pair">
              <FlipDigit digit={ss[0]} size="lg" />
              <FlipDigit digit={ss[1]} size="lg" />
            </div>
            <span className="fc-unit mono">SEC</span>
          </div>
        </div>
      </div>

      {/* Controls dock: Start/Pause/Reset + Presets + Custom Time Input */}
      <div className="fc-dock">
        <div className="fc-primary-row">
          <button
            type="button"
            className={`fc-start-btn${timerRunning ? " running" : ""}`}
            onClick={() => {
              getAudioCtx();
              if (soundOn) playFlipTick();
              if (timerSecs === 0) {
                onReset();
              }
              onToggleRun();
            }}
          >
            {timerRunning ? <Pause size={16} /> : <Play size={16} />}
            <span>{timerRunning ? "Pause" : timerSecs === 0 ? "Restart" : "Start"}</span>
          </button>

          <button
            type="button"
            className="fc-sec-btn"
            onClick={() => {
              if (soundOn) playFlipTick();
              onReset();
            }}
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>
        </div>

        <div className="fc-presets">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="fc-preset-btn mono"
              onClick={() => handlePreset(p.secs)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <form className="fc-custom-form" onSubmit={handleSetCustom}>
          <label className="fc-field mono">
            <span>H</span>
            <input
              type="number"
              min={0}
              max={23}
              value={inH}
              onChange={(e) => setInH(e.target.value)}
              aria-label="Hours"
            />
          </label>
          <label className="fc-field mono">
            <span>M</span>
            <input
              type="number"
              min={0}
              max={59}
              value={inM}
              onChange={(e) => setInM(e.target.value)}
              aria-label="Minutes"
            />
          </label>
          <label className="fc-field mono">
            <span>S</span>
            <input
              type="number"
              min={0}
              max={59}
              value={inS}
              onChange={(e) => setInS(e.target.value)}
              aria-label="Seconds"
            />
          </label>
          <button type="submit" className="fc-set-btn">
            Set Time
          </button>
        </form>
      </div>
    </div>
  );
}

interface FlipClockInlineProps {
  timerSecs: number;
  timerRunning: boolean;
  onToggleRun: () => void;
  onReset: () => void;
  onApplyTime: (totalSecs: number) => void;
  onExpand: () => void;
  compact?: boolean;
  muted?: boolean;
}

/**
 * Visible split-flap mechanical Flip Clock panel rendered right inside the Skills section
 * (both desktop and mobile). Users see the flipping cards immediately, set any time,
 * toggle the mechanical clack sound, switch Yellow/Dark, or expand to full-screen.
 */
export function FlipClockInline({
  timerSecs,
  timerRunning,
  onToggleRun,
  onReset,
  onApplyTime,
  onExpand,
  compact = false,
  muted = false,
}: FlipClockInlineProps) {
  const [soundOn, setSoundOn] = useState(true);
  const [theme, setTheme] = useState<FlipTheme>("obsidian");
  const [showCustom, setShowCustom] = useState(!compact);
  const [inH, setInH] = useState("0");
  const [inM, setInM] = useState("45");
  const [inS, setInS] = useState("0");
  const prevSecsRef = useRef<number>(timerSecs);

  useEffect(() => {
    try {
      const savedSound = window.localStorage.getItem("sg-flip-sound");
      const savedTheme = window.localStorage.getItem("sg-flip-theme");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (savedSound === "0") setSoundOn(false);
      if (savedTheme === "yellow" || savedTheme === "obsidian") setTheme(savedTheme);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const prev = prevSecsRef.current;
    prevSecsRef.current = timerSecs;
    if (!soundOn || muted) return;
    if (timerSecs !== prev && timerRunning) {
      if (timerSecs === 0) playTimerDoneChime();
      else playFlipTick();
    }
  }, [timerSecs, timerRunning, soundOn, muted]);

  const { showHours, hh, mm, ss } = splitTime(timerSecs);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    try { window.localStorage.setItem("sg-flip-sound", next ? "1" : "0"); } catch {}
    if (next) playFlipTick();
  };

  const toggleTheme = () => {
    const next: FlipTheme = theme === "obsidian" ? "yellow" : "obsidian";
    setTheme(next);
    try { window.localStorage.setItem("sg-flip-theme", next); } catch {}
  };

  const handlePreset = (secs: number) => {
    setInH(String(Math.floor(secs / 3600)));
    setInM(String(Math.floor((secs % 3600) / 60)));
    setInS(String(secs % 60));
    if (soundOn) playFlipTick();
    onApplyTime(secs);
  };

  const handleSetCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const h = Math.max(0, Math.min(23, Number(inH) || 0));
    const m = Math.max(0, Math.min(59, Number(inM) || 0));
    const s = Math.max(0, Math.min(59, Number(inS) || 0));
    const total = h * 3600 + m * 60 + s;
    if (total <= 0) return;
    if (soundOn) playFlipTick();
    onApplyTime(total);
  };

  return (
    <section
      className={`fci fci-theme-${theme}${compact ? " fci-compact" : ""}`}
      aria-label="Flip Clock Study Timer"
    >
      <div className="fci-head-row">
        <span className="fci-title mono">
          {timerRunning && <span className="timer-live-dot" aria-hidden="true" style={{ marginRight: 6 }} />}
          {timerRunning ? "FLIP CLOCK · RUNNING" : timerSecs === 0 ? "FLIP CLOCK · TIME UP" : "FLIP CLOCK"}
        </span>
        <div className="fci-icon-group">
          <button
            type="button"
            className="fci-mini-btn"
            onClick={toggleTheme}
            title={theme === "obsidian" ? "Classic Yellow look" : "Obsidian Dark look"}
            aria-label="Switch flip clock theme"
          >
            <span className={`fc-swatch ${theme}`} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`fci-mini-btn${soundOn ? " on" : ""}`}
            onClick={toggleSound}
            title={soundOn ? "Flip sound ON" : "Flip sound OFF"}
            aria-label={soundOn ? "Mute flip sound" : "Enable flip sound"}
          >
            {soundOn ? <Volume2 size={13} /> : <VolumeX size={13} />}
          </button>
          <button
            type="button"
            className="fci-mini-btn"
            onClick={onExpand}
            title="Open full-screen Flip Clock"
            aria-label="Open full-screen Flip Clock"
          >
            <Maximize2 size={13} />
          </button>
        </div>
      </div>

      <div className="fci-display">
        <div className={`fc-board fci-board${showHours ? " has-hours" : ""}`}>
          {showHours && (
            <>
              <div className="fc-pair">
                <FlipDigit digit={hh[0]} size="md" />
                <FlipDigit digit={hh[1]} size="md" />
              </div>
              <span className="fci-colon" aria-hidden="true">:</span>
            </>
          )}
          <div className="fc-pair">
            <FlipDigit digit={mm[0]} size="md" />
            <FlipDigit digit={mm[1]} size="md" />
          </div>
          <span className="fci-colon" aria-hidden="true">:</span>
          <div className="fc-pair">
            <FlipDigit digit={ss[0]} size="md" />
            <FlipDigit digit={ss[1]} size="md" />
          </div>
        </div>
      </div>

      <div className="fci-controls">

        <div className="fci-action-row">
          <button
            type="button"
            className={`fci-start-btn${timerRunning ? " running" : ""}`}
            onClick={() => {
              getAudioCtx();
              if (soundOn) playFlipTick();
              if (timerSecs === 0) onReset();
              onToggleRun();
            }}
          >
            {timerRunning ? <Pause size={13} /> : <Play size={13} />}
            <span>{timerRunning ? "Pause" : timerSecs === 0 ? "Restart" : "Start"}</span>
          </button>

          <button
            type="button"
            className="fci-sec-btn"
            onClick={() => {
              if (soundOn) playFlipTick();
              onReset();
            }}
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>

          {compact && (
            <button
              type="button"
              className="fci-sec-btn mono"
              onClick={() => setShowCustom((v) => !v)}
            >
              {showCustom ? "Hide" : "Set"}
            </button>
          )}
        </div>

        <div className="fci-presets">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="fci-preset mono"
              onClick={() => handlePreset(p.secs)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {showCustom && (
          <form className="fci-custom-form" onSubmit={handleSetCustom}>
            <label className="fci-field mono">
              <span>H</span>
              <input type="number" min={0} max={23} value={inH} onChange={(e) => setInH(e.target.value)} aria-label="Hours" />
            </label>
            <label className="fci-field mono">
              <span>M</span>
              <input type="number" min={0} max={59} value={inM} onChange={(e) => setInM(e.target.value)} aria-label="Minutes" />
            </label>
            <label className="fci-field mono">
              <span>S</span>
              <input type="number" min={0} max={59} value={inS} onChange={(e) => setInS(e.target.value)} aria-label="Seconds" />
            </label>
            <button type="submit" className="fci-set-btn">Set Time</button>
          </form>
        )}
      </div>
    </section>
  );
}
