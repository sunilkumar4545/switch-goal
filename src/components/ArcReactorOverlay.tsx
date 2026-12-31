"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

export type CelebrationEvent = {
  id: number;
  tier: "task" | "day" | "week";
  title: string;
  subtitle: string;
  quote: string;
  xp: number;
  label?: string;
};

interface Props {
  event: CelebrationEvent | null;
  animationsEnabled: boolean;
  onClose: () => void;
}

/**
 * Clean Arc Reactor completion feedback:
 *  - tier "task": compact glowing blue Arc Reactor center overlay + "MISSION ACCOMPLISHED" + +XP
 *  - tier "day":  sleek JARVIS HUD notification at top-right/bottom-center
 *  - tier "week": cinematic full-screen Stark suit-up celebration
 */
export function ArcReactorOverlay({ event, animationsEnabled, onClose }: Props) {
  useEffect(() => {
    if (!event) return;
    const ms = event.tier === "week" ? 5200 : event.tier === "day" ? 4200 : 2400;
    const t = window.setTimeout(onClose, ms);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [event, onClose]);

  if (!event) return null;

  if (event.tier === "day") {
    return (
      <div
        className={`jarvis-toast${animationsEnabled ? " fx-on" : ""}`}
        role="status"
        aria-live="polite"
        onClick={onClose}
      >
        <div className="jarvis-mini-core" aria-hidden="true">
          <div className="arc-core-dot" />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="jarvis-tag">J.A.R.V.I.S. // {event.label || "DAILY PROTOCOL COMPLETE"}</div>
          <div className="jarvis-title">{event.title}</div>
          <div className="jarvis-quote">&ldquo;{event.quote}&rdquo;</div>
        </div>
        <div className="jarvis-xp mono">+{event.xp} XP</div>
      </div>
    );
  }

  const isWeek = event.tier === "week";

  return (
    <div
      className={`arc-backdrop${isWeek ? " is-week" : ""}${animationsEnabled ? " fx-on" : ""}`}
      role="status"
      aria-live="polite"
      onClick={onClose}
    >
      <div className={`arc-card${isWeek ? " is-week" : ""}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="arc-close" aria-label="Dismiss" onClick={onClose}>
          <X size={16} />
        </button>

        {/* Glowing Electric-Blue Arc Reactor SVG */}
        <div className={`arc-reactor-wrap${isWeek ? " lg" : ""}`} aria-hidden="true">
          <svg viewBox="0 0 160 160" className="arc-svg">
            <defs>
              <radialGradient id="arcGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#e0f7ff" stopOpacity="1" />
                <stop offset="38%" stopColor="#38bdf8" stopOpacity="0.95" />
                <stop offset="72%" stopColor="#0284c7" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="80" cy="80" r="74" fill="url(#arcGlow)" opacity="0.55" />
            {/* Outer segmented ring */}
            <g className="arc-spin-slow">
              <circle cx="80" cy="80" r="62" fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="16 8" opacity="0.9" />
              <circle cx="80" cy="80" r="54" fill="none" stroke={isWeek ? "#d4af37" : "#7dd3fc"} strokeWidth="1.5" strokeDasharray="6 6" opacity="0.8" />
            </g>
            {/* Counter-rotating inner coil */}
            <g className="arc-spin-rev">
              <circle cx="80" cy="80" r="42" fill="none" stroke="#0ea5e9" strokeWidth="5" strokeDasharray="18 10" />
            </g>
            {/* Mark-6/85 inverted triangle core */}
            <polygon points="80,108 56,64 104,64" fill="none" stroke="#bae6fd" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="80" cy="80" r="18" fill="#e0f7ff" />
            <circle cx="80" cy="80" r="12" fill="#38bdf8" opacity="0.65" />
          </svg>
        </div>

        <div className="arc-eyebrow mono">{event.label || (isWeek ? "WEEK PROTOCOL CLEARED" : "STARK HUD // TASK COMPLETE")}</div>
        <h3 className="arc-title">{event.title}</h3>
        <div className="arc-xp mono">+{event.xp} XP</div>
        <p className="arc-quote">&ldquo;{event.quote}&rdquo;</p>
        {event.subtitle && <div className="arc-sub mono">{event.subtitle}</div>}

        {isWeek && (
          <button type="button" className="btn-ink" style={{ marginTop: 18 }} onClick={onClose}>
            Continue Mission
          </button>
        )}
      </div>
    </div>
  );
}
