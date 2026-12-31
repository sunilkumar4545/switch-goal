"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  ExternalLink,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Search,
  Terminal,
  AlertCircle,
  Briefcase,
  Table2,
  Volume2,
  VolumeX,
  Zap,
  ZapOff,
} from "lucide-react";
import type { ActiveTab, ItemStatus, LldProblem, ProjectTask, SkillItem, StarStory, TrackerState } from "@/data/types";
import { getSkillStats } from "@/lib/calculations";
import { buildAdaptiveDailyPlan, formatHrs, type StudyLane, type StudyPackItem } from "@/lib/dailyPlanner";
import { MasterSheetView } from "@/components/MasterSheetView";
import { ArcReactorOverlay, type CelebrationEvent } from "@/components/ArcReactorOverlay";
import { getStarkQuote, loadFxPrefs, playCelebrationSfx, saveFxPrefs, type FxPrefs } from "@/lib/starkFx";

interface Props {
  state: TrackerState;
  selectedSkillKey: string;
  onSelectSkill: (key: string) => void;
  onUpdateItem: (skillKey: string, itemId: string, patch: Partial<SkillItem>) => void;
  onUpdateLld?: (id: string, patch: Partial<LldProblem>) => void;
  onUpdateProject?: (id: string, patch: Partial<ProjectTask>) => void;
  onUpdateStar?: (id: string, patch: Partial<StarStory>) => void;
  onUpdateWeek?: (week: number, patch: { status?: ItemStatus; rating?: number | null }) => void;
  onNavigate?: (tab: ActiveTab) => void;
}

const LANE_META: Record<StudyLane, { label: string; desc: string; icon: typeof BookOpen; accent: string }> = {
  revisit: { label: "Quick Revision", desc: "Low confidence (≤ 2) from earlier days", icon: AlertCircle, accent: "#e23636" },
  concept: { label: "Core Theory", desc: "Concepts & interview architecture", icon: BookOpen, accent: "#d4af37" },
  practice: { label: "Hands-On Practice", desc: "Java programs, SQL, LLD & flagship build", icon: Terminal, accent: "#e23636" },
  dsa: { label: "DSA Problem Solving", desc: "Ordered Easy → Medium → Hard", icon: Code2, accent: "#20b476" },
  career: { label: "Career & Behavioural", desc: "STAR stories, mocks, interviews & offers", icon: Briefcase, accent: "#5b9dff" },
};

function formatClock(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SkillsView({ state, selectedSkillKey, onSelectSkill, onUpdateItem, onUpdateLld, onUpdateProject, onUpdateStar, onUpdateWeek, onNavigate }: Props) {
  const [mode, setMode] = useState<"daily" | "sheet" | "library">("daily");
  const [dailyHours, setDailyHours] = useState<number>(3);
  const [includeStretch, setIncludeStretch] = useState<boolean>(false);
  const [includeAwareness, setIncludeAwareness] = useState<boolean>(false);
  const [showSyllabus, setShowSyllabus] = useState<boolean>(true);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [expandedUid, setExpandedUid] = useState<string | null>(null);

  // Built-in study timer (defaults to 45m focus block)
  const [timerPreset, setTimerPreset] = useState<number>(45);
  const [timerSecs, setTimerSecs] = useState<number>(45 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  // Stark HUD FX preferences & active celebration overlay
  const [fxPrefs, setFxPrefs] = useState<FxPrefs>({ sound: true, animations: true });
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null);
  const celebSeqRef = useRef(0);

  // Library browser state
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [weekFilter, setWeekFilter] = useState("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Load saved daily preferences cleanly once
  useEffect(() => {
    try {
      const savedHrs = Number(window.localStorage.getItem("sg-daily-hrs"));
      const savedDay = Number(window.localStorage.getItem("sg-active-day"));
      if (savedHrs >= 1.5 && savedHrs <= 6) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setDailyHours(savedHrs);
      }
      if (savedDay >= 1) setSelectedDay(savedDay);
      setFxPrefs(loadFxPrefs());
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleFx = (key: keyof FxPrefs) => {
    setFxPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveFxPrefs(next);
      return next;
    });
  };

  useEffect(() => {
    try {
      window.localStorage.setItem("sg-daily-hrs", String(dailyHours));
      window.localStorage.setItem("sg-active-day", String(selectedDay));
    } catch {
      // ignore
    }
  }, [dailyHours, selectedDay]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSecs((s) => {
        if (s <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const plans = useMemo(
    () => buildAdaptiveDailyPlan(state, dailyHours, includeStretch, includeAwareness),
    [state, dailyHours, includeStretch, includeAwareness]
  );

  const safeDayIndex = Math.max(0, Math.min(plans.length - 1, selectedDay - 1));
  const currentPlan = plans[safeDayIndex];
  const nextPlan = plans[safeDayIndex + 1] ?? null;

  const weekDays = useMemo(
    () => (currentPlan ? plans.filter((p) => p.week === currentPlan.week) : []),
    [plans, currentPlan]
  );

  // Live deterministic XP computed directly from saved progress (persists automatically!)
  const totalXp = useMemo(() => {
    let xp = 0;
    for (const p of plans) {
      for (const it of p.items) {
        if (it.status === "Completed") {
          xp += it.lane === "concept" || it.source === "lld" ? 150 : 100;
        }
      }
      if (p.totalItems > 0 && p.completedItems === p.totalItems) xp += 350;
    }
    const weeks = Array.from(new Set(plans.map((p) => p.week)));
    for (const w of weeks) {
      const wd = plans.filter((p) => p.week === w);
      if (wd.length > 0 && wd.every((d) => d.totalItems > 0 && d.completedItems === d.totalItems)) {
        xp += 1000;
      }
    }
    return xp;
  }, [plans]);

  const fireCelebration = (tier: "task" | "day" | "week", title: string, subtitle: string, xp: number, label?: string) => {
    if (fxPrefs.sound) playCelebrationSfx(tier);
    if (!fxPrefs.animations) return;
    celebSeqRef.current += 1;
    setCelebration({
      id: celebSeqRef.current,
      tier,
      title,
      subtitle,
      quote: getStarkQuote(tier),
      xp,
      label,
    });
  };

  const applyItemPatch = (item: StudyPackItem, patch: { status?: ItemStatus; confidence?: number | null; notes?: string }) => {
    if (item.source === "skill" && item.sheetKey) {
      onUpdateItem(item.sheetKey, item.itemId, patch);
    } else if (item.source === "lld" && onUpdateLld) {
      const lldPatch: Partial<LldProblem> = {};
      if (patch.status !== undefined) lldPatch.status = patch.status;
      if (patch.notes !== undefined) lldPatch.notes = patch.notes;
      onUpdateLld(item.itemId, lldPatch);
    } else if (item.source === "project" && onUpdateProject) {
      const projPatch: Partial<ProjectTask> = {};
      if (patch.status !== undefined) projPatch.status = patch.status;
      if (patch.notes !== undefined) projPatch.notes = patch.notes;
      onUpdateProject(item.itemId, projPatch);
    } else if (item.source === "star" && onUpdateStar) {
      const starPatch: Partial<StarStory> = {};
      if (patch.status !== undefined) starPatch.rehearsed = patch.status === "Completed";
      if (patch.notes !== undefined) starPatch.notes = patch.notes;
      onUpdateStar(item.itemId, starPatch);
    } else if (item.source === "action" && onUpdateWeek) {
      if (patch.status !== undefined) onUpdateWeek(item.targetWeek, { status: patch.status });
    }
  };

  const updatePackItem = (item: StudyPackItem, patch: { status?: ItemStatus; confidence?: number | null; notes?: string }) => {
    const completing = patch.status === "Completed" && item.status !== "Completed";
    applyItemPatch(item, patch);

    if (completing && currentPlan) {
      const remainingOnDay = currentPlan.items.filter((i) => i.uid !== item.uid && i.status !== "Completed").length;
      const otherWeekDaysIncomplete = weekDays.filter(
        (d) => d.day !== currentPlan.day && d.completedItems < d.totalItems
      ).length;

      if (remainingOnDay === 0 && otherWeekDaysIncomplete === 0) {
        fireCelebration(
          "week",
          `WEEK ${String(currentPlan.week).padStart(2, "0")} CLEARED`,
          `${currentPlan.weekTheme} — full week 100% locked`,
          1000,
          "MARK 85 // WEEK COMPLETE"
        );
      } else if (remainingOnDay === 0) {
        fireCelebration(
          "day",
          `Day ${currentPlan.day} Complete (${currentPlan.totalItems}/${currentPlan.totalItems})`,
          currentPlan.weekTheme,
          350,
          "DAILY PROTOCOL COMPLETE"
        );
      } else {
        const xp = item.lane === "concept" || item.source === "lld" ? 150 : 100;
        fireCelebration(
          "task",
          "MISSION ACCOMPLISHED",
          `${item.sheetLabel} · ${item.title.slice(0, 48)}${item.title.length > 48 ? "…" : ""}`,
          xp
        );
      }
    }
  };

  const toggleWholeDay = (dayPlan: typeof currentPlan) => {
    const allDone = dayPlan.totalItems > 0 && dayPlan.completedItems === dayPlan.totalItems;
    const targetStatus: ItemStatus = allDone ? "Not Started" : "Completed";
    for (const it of dayPlan.items) {
      if (it.status !== targetStatus) applyItemPatch(it, { status: targetStatus });
    }
    if (!allDone) {
      const otherWeekDaysIncomplete = plans.filter(
        (d) => d.week === dayPlan.week && d.day !== dayPlan.day && d.completedItems < d.totalItems
      ).length;
      if (otherWeekDaysIncomplete === 0) {
        fireCelebration(
          "week",
          `WEEK ${String(dayPlan.week).padStart(2, "0")} CLEARED`,
          `${dayPlan.weekTheme} — full week 100% locked`,
          1000,
          "MARK 85 // WEEK COMPLETE"
        );
      } else {
        fireCelebration(
          "day",
          `Day ${dayPlan.day} Complete (${dayPlan.totalItems}/${dayPlan.totalItems})`,
          dayPlan.weekTheme,
          350,
          "DAILY PROTOCOL COMPLETE"
        );
      }
    }
  };

  // Library computations
  const skill = state.skills.find((s) => s.key === selectedSkillKey) ?? state.skills[0];
  const stats = getSkillStats(skill);

  const weeksAvailable = useMemo(() => {
    const s = new Set<number>();
    skill.items.forEach((i) => { if (i.targetWeek) s.add(i.targetWeek); });
    return Array.from(s).sort((a, b) => a - b);
  }, [skill]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return skill.items.filter((item) => {
      if (tierFilter !== "All" && item.tier !== tierFilter) return false;
      if (statusFilter !== "All" && item.status !== statusFilter) return false;
      if (weekFilter !== "All" && String(item.targetWeek) !== weekFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.category ?? ""} ${item.subtopics ?? ""} ${item.approach ?? ""} ${item.interviewQuestions ?? ""} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [skill, query, tierFilter, statusFilter, weekFilter]);

  const statusCls = (s: ItemStatus) => (s === "Completed" ? "completed" : s === "In Progress" ? "in-progress" : "");
  const tierCls = (t: string) => (t === "Core" ? "badge-core" : t === "Stretch" ? "badge-stretch" : "badge-awareness");

  const lanesOrdered: StudyLane[] = ["revisit", "concept", "practice", "dsa", "career"];

  return (
    <div>
      {/* Header */}
      <div className="section-head">
        <div>
          <p className="section-eyebrow">Adaptive Study Engine · 409 Items + 45 Project + 24 LLD</p>
          <h2 className="section-title">
            Daily <span className="serif-italic">{dailyHours}h parallel</span> learning pack
          </h2>
          <p className="section-desc">
            Learn theory, hands-on practice, and Easy→Medium DSA side by side every day. Your next day adapts automatically based on today&apos;s completion percentage and confidence ratings.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            className={mode === "daily" ? "btn-ink" : "btn-outline"}
            onClick={() => setMode("daily")}
          >
            <Layers size={14} /> Daily {dailyHours}h Pack
          </button>
          <button
            type="button"
            className={mode === "sheet" ? "btn-ink" : "btn-outline"}
            onClick={() => setMode("sheet")}
          >
            <Table2 size={14} /> Master Sheet (16 Wks)
          </button>
          <button
            type="button"
            className={mode === "library" ? "btn-ink" : "btn-outline"}
            onClick={() => setMode("library")}
          >
            <BookOpen size={14} /> All 22 Tracks
          </button>
        </div>
      </div>

      {/* ====================================================================
          MODE 1: ADAPTIVE DAILY 3-HOUR PARALLEL LEARNING PACK
          ==================================================================== */}
      {mode === "daily" && currentPlan && (
        <div key={`day-mode-${dailyHours}-${includeStretch}-${includeAwareness}`} className="view-stage">
          {/* Dark Command Header: Day Controls + Daily Budget + Focus Timer */}
          <div className="dp-command">
            <div className="dp-day-nav">
              <button
                type="button"
                className="btn-ghost-dark"
                disabled={currentPlan.day <= 1}
                onClick={() => { setSelectedDay(Math.max(1, currentPlan.day - 1)); setExpandedUid(null); }}
              >
                <ChevronLeft size={14} /> Prev
              </button>

              <div className="dp-day-title">
                <span className="mono dp-day-kicker">
                  WEEK {String(currentPlan.week).padStart(2, "0")} · {currentPlan.phase.toUpperCase()}
                </span>
                <h3>
                  DAY {String(currentPlan.day).padStart(2, "0")} <span>/ {plans.length}</span>
                </h3>
                <p>{currentPlan.weekTheme}</p>
              </div>

              <button
                type="button"
                className="btn-ghost-dark"
                disabled={currentPlan.day >= plans.length}
                onClick={() => { setSelectedDay(Math.min(plans.length, currentPlan.day + 1)); setExpandedUid(null); }}
              >
                Next <ChevronRight size={14} />
              </button>
            </div>

            <div className="dp-controls-right">
              {/* Budget selector */}
              <div className="dp-ctrl-group">
                <span className="dp-ctrl-label">Daily Goal</span>
                <div style={{ display: "flex", gap: 4 }}>
                  {[2, 3, 4].map((h) => (
                    <button
                      key={h}
                      type="button"
                      className={dailyHours === h ? "dp-chip active" : "dp-chip"}
                      onClick={() => { setDailyHours(h); setExpandedUid(null); }}
                    >
                      {h}h
                    </button>
                  ))}
                  <button
                    type="button"
                    className={includeStretch ? "dp-chip active" : "dp-chip"}
                    title="Include Stretch items in daily packs"
                    onClick={() => setIncludeStretch((v) => !v)}
                  >
                    +Stretch
                  </button>
                  <button
                    type="button"
                    className={includeAwareness ? "dp-chip active" : "dp-chip"}
                    title="Include Awareness theory modules in daily packs"
                    onClick={() => setIncludeAwareness((v) => !v)}
                  >
                    +Aware
                  </button>
                </div>
              </div>

              {/* Built-in Study Timer */}
              <div className="dp-ctrl-group">
                <span className="dp-ctrl-label">
                  {timerRunning && <span className="timer-live-dot" aria-hidden="true" />}
                  {timerRunning ? "Deep Focus Live" : "Focus Timer"}
                </span>
                <div className="dp-timer">
                  <span className="mono dp-timer-clock">{formatClock(timerSecs)}</span>
                  <button
                    type="button"
                    className="dp-chip active"
                    onClick={() => setTimerRunning((v) => !v)}
                    aria-label={timerRunning ? "Pause timer" : "Start timer"}
                  >
                    {timerRunning ? <Pause size={12} /> : <Play size={12} />}
                  </button>
                  <button
                    type="button"
                    className="dp-chip"
                    onClick={() => { setTimerRunning(false); setTimerSecs(timerPreset * 60); }}
                    aria-label="Reset timer"
                  >
                    <RotateCcw size={12} />
                  </button>
                  <select
                    className="dp-timer-select"
                    value={timerPreset}
                    onChange={(e) => {
                      const mins = Number(e.target.value);
                      setTimerPreset(mins);
                      setTimerRunning(false);
                      setTimerSecs(mins * 60);
                    }}
                  >
                    <option value={25}>25m</option>
                    <option value={45}>45m</option>
                    <option value={60}>60m</option>
                    <option value={90}>90m</option>
                    <option value={180}>3h</option>
                  </select>
                </div>
              </div>

              {/* Stark HUD XP + Sound / Animation Controls */}
              <div className="dp-ctrl-group">
                <span className="dp-ctrl-label">Stark HUD</span>
                <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                  <span className="dp-xp-badge mono" title="Total XP from completed tasks, days, and weeks">
                    {totalXp.toLocaleString()} XP
                  </span>
                  <button
                    type="button"
                    className={fxPrefs.sound ? "dp-chip active" : "dp-chip"}
                    onClick={() => toggleFx("sound")}
                    title={fxPrefs.sound ? "Sound effects ON" : "Sound effects OFF"}
                    aria-label={fxPrefs.sound ? "Mute sound effects" : "Enable sound effects"}
                  >
                    {fxPrefs.sound ? <Volume2 size={13} /> : <VolumeX size={13} />}
                  </button>
                  <button
                    type="button"
                    className={fxPrefs.animations ? "dp-chip active" : "dp-chip"}
                    onClick={() => toggleFx("animations")}
                    title={fxPrefs.animations ? "Celebration animations ON" : "Celebration animations OFF"}
                    aria-label={fxPrefs.animations ? "Disable animations" : "Enable animations"}
                  >
                    {fxPrefs.animations ? <Zap size={13} /> : <ZapOff size={13} />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Current Week Day-Map Strip */}
          <div className="dp-week-strip">
            <div className="dp-week-strip-head">
              <span className="mono" style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase" }}>
                Week {currentPlan.week} Schedule ({weekDays.length} days) ·{" "}
                <span style={{ color: "var(--forest)" }}>
                  {weekDays.filter((d) => d.completionPct >= 85).length}/{weekDays.length} cleared
                </span>
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: "4px 10px", fontSize: 11 }}
                  disabled={currentPlan.week <= 1}
                  onClick={() => {
                    const prev = plans.find((p) => p.week === currentPlan.week - 1);
                    if (prev) setSelectedDay(prev.day);
                  }}
                >
                  ← Week {Math.max(1, currentPlan.week - 1)}
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: "4px 10px", fontSize: 11 }}
                  disabled={currentPlan.week >= plans[plans.length - 1].week}
                  onClick={() => {
                    const nxt = plans.find((p) => p.week === currentPlan.week + 1);
                    if (nxt) setSelectedDay(nxt.day);
                  }}
                >
                  Week {Math.min(plans[plans.length - 1].week, currentPlan.week + 1)} →
                </button>
              </div>
            </div>
            <div className="dp-day-pills">
              {weekDays.map((wd) => {
                const isActive = wd.day === currentPlan.day;
                const allDone = wd.totalItems > 0 && wd.completedItems === wd.totalItems;
                const stateCls =
                  wd.completionPct >= 85
                    ? "done"
                    : wd.mode === "recovery"
                      ? "recovery"
                      : wd.completionPct > 0
                        ? "partial"
                        : "";
                return (
                  <div key={wd.day} className="dp-day-slot">
                    <button
                      type="button"
                      className={`dp-day-pill ${stateCls}${isActive ? " active" : ""}`}
                      onClick={() => { setSelectedDay(wd.day); setExpandedUid(null); }}
                    >
                      <span className="mono" style={{ fontSize: 11, fontWeight: 700 }}>D{wd.day}</span>
                      <span className="mono" style={{ fontSize: 10 }}>{wd.completionPct}%</span>
                      <div className="dp-pill-bar">
                        <div style={{ width: `${wd.completionPct}%` }} />
                      </div>
                    </button>
                    <label className={`dp-day-check${allDone ? " checked" : ""}`} title={`Mark Day ${wd.day} ${allDone ? "incomplete" : "complete"}`}>
                      <input
                        type="checkbox"
                        checked={allDone}
                        onChange={() => toggleWholeDay(wd)}
                        aria-label={`Mark Day ${wd.day} complete`}
                      />
                      <span className="dp-day-check-box">{allDone ? <Check size={10} strokeWidth={3} /> : null}</span>
                      <span className="mono" style={{ fontSize: 9.5 }}>{allDone ? "DONE" : "TICK"}</span>
                    </label>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Progress % + Adaptive Day N+1 Forecast */}
          <div key={`day-${currentPlan.day}`} className="dp-stage">
          <div className="dp-adapt-grid">
            <div className="panel dp-progress-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div>
                  <span className="detail-label" style={{ marginBottom: 4 }}>Today&apos;s Completion</span>
                  <div className="mono" style={{ fontSize: 38, fontWeight: 800, lineHeight: 1 }}>
                    {currentPlan.completionPct}%
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 6 }}>
                    {currentPlan.completedItems}/{currentPlan.totalItems} items · {formatHrs(currentPlan.completedHrs)} / {formatHrs(currentPlan.plannedHrs)}
                  </div>
                </div>
                <span className={`badge ${currentPlan.mode === "recovery" ? "badge-must" : currentPlan.mode === "adapted" ? "badge-should" : currentPlan.mode === "on-track" ? "badge-done" : "badge-core"}`}>
                  {currentPlan.mode === "on-track" ? "ON TRACK" : currentPlan.mode === "adapted" ? "ADAPTED" : currentPlan.mode === "recovery" ? "RECOVERY" : "BASE PACK"}
                </span>
              </div>
              <div className="bar-track" style={{ marginTop: 14, height: 10 }}>
                <div
                  className={`bar-fill ${currentPlan.completionPct >= 85 ? "forest" : currentPlan.completionPct >= 50 ? "ochre" : currentPlan.completionPct > 0 ? "crimson" : ""}`}
                  style={{ width: `${currentPlan.completionPct}%` }}
                />
              </div>
              <p style={{ margin: "10px 0 0", fontSize: 12.5, color: "var(--ink-muted)", lineHeight: 1.45 }}>
                {currentPlan.reason}
              </p>
            </div>

            <div className="panel dp-next-card">
              {nextPlan ? (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                    <div>
                      <span className="detail-label" style={{ marginBottom: 4 }}>Next Up · Adaptive Preview</span>
                      <h4 style={{ margin: 0, fontSize: 20, fontWeight: 900 }}>
                        Day {nextPlan.day} —{" "}
                        <span className="serif-italic" style={{ color: nextPlan.mode === "recovery" ? "var(--crimson)" : nextPlan.mode === "adapted" ? "var(--ochre)" : "var(--forest)" }}>
                          {nextPlan.mode === "recovery"
                            ? "Recovery Pack"
                            : nextPlan.mode === "adapted"
                              ? `Adapted (+${nextPlan.carryOverCount} carried)`
                              : nextPlan.mode === "on-track"
                                ? "Full Optimal Pack"
                                : "Standard Plan"}
                        </span>
                      </h4>
                      <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "var(--ink-muted)", lineHeight: 1.45 }}>
                        {nextPlan.reason}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 16 }}>
                    <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                      {nextPlan.totalItems} items · {formatHrs(nextPlan.plannedHrs)}
                      {nextPlan.revisitCount > 0 ? ` · ${nextPlan.revisitCount} revisit` : ""}
                    </span>
                    <button
                      type="button"
                      className="btn-ink"
                      onClick={() => { setSelectedDay(nextPlan.day); setExpandedUid(null); }}
                    >
                      Continue to Day {nextPlan.day} <ArrowRight size={14} />
                    </button>
                  </div>
                </>
              ) : (
                <div>
                  <span className="detail-label">Final Day</span>
                  <h4 style={{ margin: 0, fontSize: 20, fontWeight: 900 }}>You reached the end of the curriculum pack.</h4>
                  <p style={{ margin: "8px 0 0", fontSize: 13, color: "var(--ink-muted)" }}>
                    Switch to All 22 Tracks or Pipeline to polish weak areas and close offers.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Exact Excel Week Syllabus & Matched K_Resources Strip */}
          {currentPlan.weekMeta && (
            <div className="dp-syllabus">
              <div className="dp-week-strip-head" style={{ marginBottom: showSyllabus ? 12 : 0 }}>
                <span className="mono" style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase" }}>
                  Week {currentPlan.week} Excel Syllabus · {currentPlan.weekTheme}
                </span>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ padding: "4px 10px", fontSize: 11 }}
                  onClick={() => setShowSyllabus((v) => !v)}
                >
                  {showSyllabus ? "Hide syllabus" : "Show syllabus"}
                </button>
              </div>
              {showSyllabus && (
                <>
                  <div className="dp-syllabus-grid">
                    <div>
                      <div className="detail-label">Learn (Theory &amp; Concepts)</div>
                      <p className="detail-pre">{currentPlan.weekMeta.learn}</p>
                    </div>
                    <div>
                      <div className="detail-label">Build (Flagship Project)</div>
                      <p className="detail-pre">{currentPlan.weekMeta.build}</p>
                    </div>
                    <div>
                      <div className="detail-label">Practice Targets</div>
                      <p className="detail-pre">{currentPlan.weekMeta.practice}</p>
                    </div>
                    <div>
                      <div className="detail-label">Checkpoint &amp; Action</div>
                      <p className="detail-pre" style={{ marginBottom: 6 }}>{currentPlan.weekMeta.interviewActions}</p>
                      <div style={{ fontSize: 11.5, background: "var(--paper)", padding: "5px 8px", borderLeft: "2px solid var(--ochre)" }}>
                        <strong>Exit:</strong> {currentPlan.weekMeta.checkpoint}
                      </div>
                    </div>
                  </div>
                  {currentPlan.weekResources.length > 0 && (
                    <div className="dp-resources-row">
                      <span className="mono" style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--ink-muted)" }}>
                        Week {currentPlan.week} Resources:
                      </span>
                      {currentPlan.weekResources.slice(0, 8).map((r) =>
                        r.url ? (
                          <a
                            key={r.id}
                            href={r.url}
                            target="_blank"
                            rel="noreferrer"
                            className="badge badge-stretch"
                            style={{ display: "inline-flex", alignItems: "center", gap: 4, textTransform: "none", fontWeight: 600 }}
                          >
                            {r.resource.split(" (")[0].split(" —")[0].slice(0, 28)} <ExternalLink size={10} />
                          </a>
                        ) : (
                          <span key={r.id} className="badge badge-awareness" style={{ textTransform: "none" }}>
                            {r.resource.slice(0, 28)}
                          </span>
                        )
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Parallel Learning Lanes */}
          <div className="dp-lanes">
            {lanesOrdered.map((lane) => {
              const items = currentPlan.items.filter((i) => i.lane === lane);
              if (items.length === 0) return null;
              const meta = LANE_META[lane];
              const Icon = meta.icon;
              const laneHrs = items.reduce((s, i) => s + i.estHrs, 0);
              const laneDone = items.filter((i) => i.status === "Completed").length;

              return (
                <section key={lane} className="dp-lane">
                  <div className="dp-lane-head" style={{ borderTopColor: meta.accent }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Icon size={16} style={{ color: meta.accent }} />
                      <div>
                        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 900, textTransform: "uppercase", letterSpacing: ".04em" }}>
                          {meta.label}
                        </h4>
                        <span style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>{meta.desc}</span>
                      </div>
                    </div>
                    <span className="mono" style={{ fontSize: 11.5, fontWeight: 700, color: "var(--ink-muted)" }}>
                      {laneDone}/{items.length} · {formatHrs(laneHrs)}
                    </span>
                  </div>

                  <div className="dp-lane-items">
                    {items.map((item) => {
                      const isDone = item.status === "Completed";
                      const isOpen = expandedUid === item.uid;
                      return (
                        <article key={item.uid} className={`dp-card${isDone ? " done" : ""}${item.isCarryOver ? " carry" : ""}${item.isRevisit ? " revisit" : ""}`}>
                          <div className="dp-card-top">
                            <button
                              type="button"
                              className={`dp-check${isDone ? " checked" : ""}`}
                              aria-label={isDone ? "Mark not started" : "Mark completed"}
                              onClick={() => updatePackItem(item, { status: isDone ? "Not Started" : "Completed" })}
                            >
                              {isDone && <Check size={13} strokeWidth={3} />}
                            </button>

                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginBottom: 4 }}>
                                <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: "var(--ink-muted)", textTransform: "uppercase" }}>
                                  {item.sheetLabel}
                                </span>
                                <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>· {formatHrs(item.estHrs)}</span>
                                {item.isCarryOver && <span className="badge badge-should">Carry-over D{item.originDay}</span>}
                                {item.isRevisit && <span className="badge badge-must">Revisit ≤2</span>}
                                {item.lane === "dsa" && (
                                  <span className={`badge ${item.difficulty === "Hard" ? "badge-must" : item.difficulty === "Medium" ? "badge-should" : "badge-done"}`}>
                                    {item.difficulty}
                                  </span>
                                )}
                                {item.lane === "concept" && (
                                  <span className={`badge ${item.priority === "Must" ? "badge-must" : item.priority === "Should" ? "badge-should" : "badge-plus"}`}>
                                    {item.priority}
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                className="dp-card-title"
                                onClick={() => setExpandedUid(isOpen ? null : item.uid)}
                                style={{ textDecoration: isDone ? "line-through" : "none" }}
                              >
                                {item.title}
                              </button>
                              <div style={{ fontSize: 11.5, color: "var(--ink-muted)", marginTop: 2 }}>{item.subtitle}</div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setExpandedUid(isOpen ? null : item.uid)}
                              aria-label="Toggle study details"
                              style={{ border: 0, background: "none", cursor: "pointer", padding: 4, color: "var(--ink-muted)" }}
                            >
                              {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                            </button>
                          </div>

                          {/* Quick inline actions row */}
                          <div className="dp-card-actions">
                            <select
                              className={`status-select ${statusCls(item.status)}`}
                              value={item.status}
                              onChange={(e) => updatePackItem(item, { status: e.target.value as ItemStatus })}
                            >
                              <option value="Not Started">Not Started</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Completed">Completed</option>
                            </select>

                            {item.source === "skill" && (
                              <div className="dp-conf-row" title="Rate confidence 1-5 (≤2 auto-schedules revision)">
                                <span className="mono" style={{ fontSize: 10, color: "var(--ink-muted)", marginRight: 2 }}>Conf:</span>
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <button
                                    key={n}
                                    type="button"
                                    className={`dp-conf-btn${item.confidence === n ? (n <= 2 ? " low" : " active") : ""}`}
                                    onClick={() => updatePackItem(item, { confidence: item.confidence === n ? null : n })}
                                  >
                                    {n}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Expandable Study Card */}
                          {isOpen && (
                            <div className="dp-card-detail">
                              {item.subtopics && (
                                <div style={{ marginBottom: 10 }}>
                                  <div className="detail-label">What to Study</div>
                                  <p className="detail-pre">{item.subtopics}</p>
                                </div>
                              )}
                              {item.approach && (
                                <div style={{ marginBottom: 10 }}>
                                  <div className="detail-label">Approach / Pattern</div>
                                  <p className="detail-pre">{item.approach}</p>
                                </div>
                              )}
                              {item.interviewQuestions && (
                                <div style={{ marginBottom: 10 }}>
                                  <div className="detail-label">Interview Questions</div>
                                  <p className="detail-pre">{item.interviewQuestions}</p>
                                </div>
                              )}
                              {item.practiceTasks && (
                                <div style={{ marginBottom: 10 }}>
                                  <div className="detail-label">Practice / Key Entities</div>
                                  <p className="detail-pre">{item.practiceTasks}</p>
                                </div>
                              )}
                              {item.starFields && (
                                <div style={{ display: "grid", gap: 8, marginBottom: 10 }}>
                                  {(["situation", "task", "action", "result"] as const).map((field) => (
                                    <label key={field} style={{ display: "grid", gap: 3 }}>
                                      <span className="detail-label" style={{ marginBottom: 0 }}>{field}</span>
                                      <textarea
                                        rows={2}
                                        className="textarea-ed"
                                        value={item.starFields![field]}
                                        placeholder={`Write ${field}...`}
                                        onChange={(e) => onUpdateStar?.(item.itemId, { [field]: e.target.value })}
                                      />
                                    </label>
                                  ))}
                                </div>
                              )}
                              {item.source !== "action" && (
                                <div>
                                  <div className="detail-label">Your Study Notes (auto-saved)</div>
                                  <textarea
                                    rows={2}
                                    className="textarea-ed"
                                    value={item.notes}
                                    placeholder="Summarize key points, solution link, or doubts..."
                                    onChange={(e) => updatePackItem(item, { notes: e.target.value })}
                                  />
                                </div>
                              )}
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
                                {item.targetTab && onNavigate && (
                                  <button
                                    type="button"
                                    className="btn-ink"
                                    style={{ padding: "5px 10px", fontSize: 11 }}
                                    onClick={() => onNavigate(item.targetTab!)}
                                  >
                                    {item.actionLabel || `Open ${item.targetTab}`} <ArrowRight size={12} />
                                  </button>
                                )}
                                {item.sheetKey && (
                                  <button
                                    type="button"
                                    className="btn-outline"
                                    style={{ padding: "5px 10px", fontSize: 11 }}
                                    onClick={() => {
                                      onSelectSkill(item.sheetKey!);
                                      setMode("library");
                                    }}
                                  >
                                    Open full sheet <ArrowRight size={12} />
                                  </button>
                                )}
                                <a
                                  href="https://recall-sunil4224.vercel.app/"
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn-outline"
                                  style={{ padding: "5px 10px", fontSize: 11 }}
                                >
                                  Recall Notes <ExternalLink size={12} />
                                </a>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODE 2: MASTER 16-WEEK SPREADSHEET VIEW (ALL TOPICS & HOURS)
          ==================================================================== */}
      {mode === "sheet" && (
        <div className="view-stage">
          <MasterSheetView
            state={state}
            onJumpToWeek={(week) => {
              const first = plans.find((p) => p.week === week);
              if (first) setSelectedDay(first.day);
              setMode("daily");
            }}
            onOpenSkill={(key) => {
              onSelectSkill(key);
              setMode("library");
            }}
          />
        </div>
      )}

      {/* ====================================================================
          MODE 3: CLASSIC ALL 22 TRACKS LIBRARY
          ==================================================================== */}
      {mode === "library" && (
        <div className="skills-layout view-stage">
          <aside className="skill-rail" aria-label="Skill tracks">
            {state.skills.map((sk) => {
              const st = getSkillStats(sk);
              return (
                <button
                  key={sk.key}
                  type="button"
                  className="skill-rail-item"
                  data-active={sk.key === skill.key}
                  onClick={() => {
                    onSelectSkill(sk.key);
                    setExpandedId(null);
                    setWeekFilter("All");
                  }}
                >
                  <span className="rail-idx">{String(sk.index).padStart(2, "0")}</span>
                  <span style={{ fontWeight: sk.key === skill.key ? 700 : 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {sk.name.split(" (")[0]}
                  </span>
                  <span className="rail-count">{st.coreDone}/{st.coreTotal}</span>
                </button>
              );
            })}
          </aside>

          <div style={{ minWidth: 0 }}>
            <div className="panel" style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 6 }}>
                    <span className={`badge ${skill.priority === "Must" ? "badge-must" : skill.priority === "Should" ? "badge-should" : "badge-plus"}`}>
                      {skill.priority}
                    </span>
                    <span className="badge badge-stretch">{skill.kind === "practice" ? "Practice Set" : "Concept Sheet"}</span>
                    <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>{skill.weeks}</span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 22, fontWeight: 900, letterSpacing: "-.02em" }}>{skill.shortTitle}</h3>
                </div>
                <div style={{ minWidth: 160 }}>
                  <div className="mono" style={{ fontSize: 12, textAlign: "right", marginBottom: 5 }}>
                    <strong>{stats.coreDone}</strong>/{stats.coreTotal} core · <strong>{Math.round(stats.corePct * 100)}%</strong>
                  </div>
                  <div className="bar-track">
                    <div className={`bar-fill ${stats.corePct === 1 ? "forest" : "crimson"}`} style={{ width: `${Math.round(stats.corePct * 100)}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="filter-bar">
              <div style={{ position: "relative", flex: "1 1 220px" }}>
                <Search size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--ink-muted)" }} />
                <input
                  type="text"
                  className="input-ed"
                  style={{ width: "100%", paddingLeft: 30 }}
                  placeholder={`Filter ${skill.items.length} items...`}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <select className="select-ed" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
                <option value="All">All Tiers</option>
                <option value="Core">Core</option>
                <option value="Stretch">Stretch</option>
                <option value="Awareness">Awareness</option>
              </select>
              <select className="select-ed" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="All">All Status</option>
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
              <select className="select-ed" value={weekFilter} onChange={(e) => setWeekFilter(e.target.value)}>
                <option value="All">All Weeks</option>
                {weeksAvailable.map((w) => <option key={w} value={String(w)}>Week {w}</option>)}
              </select>
              <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>{filtered.length} shown</span>
            </div>

            <div className="table-wrap">
              <div style={{ minWidth: 820 }}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "34px 38px minmax(200px, 1fr) 130px 92px 46px 128px 72px",
                    alignItems: "center",
                    background: "var(--ink)",
                    color: "var(--ink-text)",
                    fontFamily: "var(--font-code)",
                    fontSize: 10,
                    fontWeight: 600,
                    letterSpacing: ".1em",
                    textTransform: "uppercase",
                  }}
                >
                  <div style={{ padding: "11px 0" }} />
                  <div style={{ padding: "11px 6px" }}>#</div>
                  <div style={{ padding: "11px 8px" }}>{skill.kind === "practice" ? "Question / Program" : "Topic / Module"}</div>
                  <div style={{ padding: "11px 8px" }}>{skill.kind === "practice" ? "Category / Diff" : "Priority / Hrs"}</div>
                  <div style={{ padding: "11px 6px" }}>Tier</div>
                  <div style={{ padding: "11px 6px" }}>Wk</div>
                  <div style={{ padding: "11px 6px" }}>Status</div>
                  <div style={{ padding: "11px 6px" }}>Conf.</div>
                </div>
                {filtered.map((item) => {
                  const isOpen = expandedId === item.id;
                  return (
                    <div key={item.id} style={{ background: isOpen ? "#171a23" : undefined }}>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "34px 38px minmax(200px, 1fr) 130px 92px 46px 128px 72px",
                          alignItems: "center",
                          borderBottom: "1px solid var(--paper-border)",
                        }}
                      >
                        <button
                          type="button"
                          aria-label="Toggle details"
                          onClick={() => setExpandedId(isOpen ? null : item.id)}
                          style={{ border: 0, background: "none", cursor: "pointer", padding: "12px 0", display: "grid", placeItems: "center" }}
                        >
                          {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </button>
                        <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)", padding: "10px 6px" }}>{item.num}</div>
                        <button
                          type="button"
                          onClick={() => setExpandedId(isOpen ? null : item.id)}
                          style={{ border: 0, background: "none", cursor: "pointer", textAlign: "left", padding: "10px 8px" }}
                        >
                          <div style={{ fontWeight: 700, fontSize: 13 }}>{item.title}</div>
                          {item.notes && <div className="mono" style={{ fontSize: 10.5, color: "var(--ochre)", marginTop: 2 }}>Has notes</div>}
                        </button>
                        <div style={{ padding: "10px 8px", fontSize: 11.5 }}>
                          {skill.kind === "practice" ? (
                            <>
                              <div style={{ fontWeight: 600 }}>{item.category}</div>
                              <span className={`badge ${item.difficulty === "Hard" ? "badge-must" : item.difficulty === "Medium" ? "badge-should" : "badge-done"}`} style={{ marginTop: 2 }}>
                                {item.difficulty || "—"}
                              </span>
                            </>
                          ) : (
                            <span className="mono" style={{ fontSize: 11.5 }}>
                              {item.priority} · {item.estHrs}h
                            </span>
                          )}
                        </div>
                        <div style={{ padding: "10px 6px" }}>
                          <span className={`badge ${tierCls(item.tier)}`}>{item.tier}</span>
                        </div>
                        <div className="mono" style={{ padding: "10px 6px", fontSize: 11.5 }}>
                          {item.targetWeek ? `W${item.targetWeek}` : "—"}
                        </div>
                        <div style={{ padding: "8px 6px" }}>
                          <select
                            className={`status-select ${statusCls(item.status)}`}
                            style={{ width: "100%" }}
                            value={item.status}
                            onChange={(e) => onUpdateItem(skill.key, item.id, { status: e.target.value as ItemStatus })}
                          >
                            <option value="Not Started">Not Started</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Completed">Completed</option>
                          </select>
                        </div>
                        <div style={{ padding: "8px 6px" }}>
                          <select
                            className="status-select"
                            style={{
                              width: "100%",
                              background: item.confidence && item.confidence <= 2 ? "var(--crimson-bg)" : undefined,
                              color: item.confidence && item.confidence <= 2 ? "var(--crimson)" : undefined,
                            }}
                            value={item.confidence ?? ""}
                            onChange={(e) => onUpdateItem(skill.key, item.id, { confidence: e.target.value ? Number(e.target.value) : null })}
                          >
                            <option value="">—</option>
                            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}/5</option>)}
                          </select>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="expand-row-detail">
                          {skill.kind === "practice" ? (
                            <div className="detail-cols" style={{ gridTemplateColumns: "1fr" }}>
                              <div>
                                <div className="detail-label">Concept / Approach</div>
                                <p className="detail-pre">{item.approach || "No approach note recorded."}</p>
                              </div>
                            </div>
                          ) : (
                            <div className="detail-cols">
                              <div>
                                <div className="detail-label">Detailed Subtopics</div>
                                <p className="detail-pre">{item.subtopics || "—"}</p>
                              </div>
                              <div>
                                <div className="detail-label">Frequently Asked Interview Qs</div>
                                <p className="detail-pre">{item.interviewQuestions || "—"}</p>
                              </div>
                              <div>
                                <div className="detail-label">Practice Programs / Tasks</div>
                                <p className="detail-pre">{item.practiceTasks || "—"}</p>
                              </div>
                            </div>
                          )}
                          <div>
                            <div className="detail-label">Personal Notes (auto-saved)</div>
                            <textarea
                              rows={2}
                              className="textarea-ed"
                              value={item.notes}
                              placeholder="Write key takeaways, links to your solution, or weak spots to revise..."
                              onChange={(e) => onUpdateItem(skill.key, item.id, { notes: e.target.value })}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
      <ArcReactorOverlay
        event={celebration}
        animationsEnabled={fxPrefs.animations}
        onClose={() => setCelebration(null)}
      />
    </div>
  );
}
