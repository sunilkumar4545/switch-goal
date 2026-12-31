"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  Zap,
  ZapOff,
} from "lucide-react";
import type {
  ItemStatus,
  LldProblem,
  ProjectTask,
  SkillItem,
  StarStory,
  TrackerState,
  WeeklyScorecardRow,
} from "@/data/types";
import { computeOverviewMetrics, formatShortDate } from "@/lib/calculations";
import { buildAdaptiveDailyPlan, formatHrs, type StudyLane, type StudyPackItem } from "@/lib/dailyPlanner";
import { ArcReactorOverlay, type CelebrationEvent } from "@/components/ArcReactorOverlay";
import { getStarkQuote, loadFxPrefs, playCelebrationSfx, saveFxPrefs, type FxPrefs } from "@/lib/starkFx";
import { exportStateAsJson } from "@/lib/store";

interface Props {
  state: TrackerState;
  onUpdateItem: (skillKey: string, itemId: string, patch: Partial<SkillItem>) => void;
  onUpdateLld: (id: string, patch: Partial<LldProblem>) => void;
  onUpdateProject: (id: string, patch: Partial<ProjectTask>) => void;
  onUpdateStar: (id: string, patch: Partial<StarStory>) => void;
  onUpdateWeek: (week: number, patch: { status?: ItemStatus; rating?: number | null }) => void;
  onUpdateScorecard: (week: number, patch: Partial<WeeklyScorecardRow>) => void;
}

const LANE_FILTERS: { id: "all" | StudyLane; label: string }[] = [
  { id: "all", label: "All" },
  { id: "concept", label: "Theory" },
  { id: "practice", label: "Practice" },
  { id: "dsa", label: "DSA" },
  { id: "career", label: "Career" },
  { id: "revisit", label: "Revisit" },
];

function fmtClock(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function MobileHud({
  state,
  onUpdateItem,
  onUpdateLld,
  onUpdateProject,
  onUpdateStar,
  onUpdateWeek,
  onUpdateScorecard,
}: Props) {
  const [tab, setTab] = useState<"skills" | "plan">("skills");
  const [dailyHours, setDailyHours] = useState<number>(3);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [laneFilter, setLaneFilter] = useState<"all" | StudyLane>("all");
  const [activeCardUid, setActiveCardUid] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<"study" | "qa" | "tasks" | "notes">("study");
  const [syllabusOpen, setSyllabusOpen] = useState<boolean>(false);
  const [activeWeekNum, setActiveWeekNum] = useState<number | null>(null);
  const [phaseFilter, setPhaseFilter] = useState<string>("All");

  // Compact focus timer
  const [timerPreset, setTimerPreset] = useState<number>(45);
  const [timerSecs, setTimerSecs] = useState<number>(45 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  // Stark FX prefs + celebration overlay
  const [fxPrefs, setFxPrefs] = useState<FxPrefs>({ sound: true, animations: true });
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null);
  const celebSeqRef = useRef(0);
  const dayStripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const savedDay = Number(window.localStorage.getItem("sg-active-day"));
      const savedHrs = Number(window.localStorage.getItem("sg-daily-hrs"));
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (savedDay >= 1) setSelectedDay(savedDay);
      if (savedHrs >= 2 && savedHrs <= 4) setDailyHours(savedHrs);
      setFxPrefs(loadFxPrefs());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem("sg-active-day", String(selectedDay));
      window.localStorage.setItem("sg-daily-hrs", String(dailyHours));
    } catch {
      // ignore
    }
  }, [selectedDay, dailyHours]);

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

  // Keep active day pill centered inside horizontal strip
  useEffect(() => {
    const strip = dayStripRef.current;
    const active = strip?.querySelector<HTMLElement>("[data-active=true]");
    if (strip && active) {
      strip.scrollTo({ left: active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2, behavior: "smooth" });
    }
  }, [selectedDay, tab]);

  const plans = useMemo(() => buildAdaptiveDailyPlan(state, dailyHours, false, false), [state, dailyHours]);
  const metrics = useMemo(() => computeOverviewMetrics(state), [state]);

  const safeIdx = Math.max(0, Math.min(plans.length - 1, selectedDay - 1));
  const currentPlan = plans[safeIdx];
  const nextPlan = plans[safeIdx + 1] ?? null;
  const weekDays = useMemo(
    () => (currentPlan ? plans.filter((p) => p.week === currentPlan.week) : []),
    [plans, currentPlan]
  );

  const visibleItems = useMemo(() => {
    if (!currentPlan) return [];
    if (laneFilter === "all") return currentPlan.items;
    return currentPlan.items.filter((i) => i.lane === laneFilter);
  }, [currentPlan, laneFilter]);

  const activeCard = useMemo(
    () => (activeCardUid && currentPlan ? currentPlan.items.find((i) => i.uid === activeCardUid) ?? null : null),
    [activeCardUid, currentPlan]
  );

  const totalXp = useMemo(() => {
    let xp = 0;
    for (const p of plans) {
      for (const it of p.items) {
        if (it.status === "Completed") xp += it.lane === "concept" || it.source === "lld" ? 150 : 100;
      }
      if (p.totalItems > 0 && p.completedItems === p.totalItems) xp += 350;
    }
    const ws = Array.from(new Set(plans.map((p) => p.week)));
    for (const w of ws) {
      const wd = plans.filter((p) => p.week === w);
      if (wd.length > 0 && wd.every((d) => d.totalItems > 0 && d.completedItems === d.totalItems)) xp += 1000;
    }
    return xp;
  }, [plans]);

  const toggleFx = (key: keyof FxPrefs) => {
    setFxPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveFxPrefs(next);
      return next;
    });
  };

  const fireCelebration = (tier: "task" | "day" | "week", title: string, subtitle: string, xp: number, label?: string) => {
    if (fxPrefs.sound) playCelebrationSfx(tier);
    if (!fxPrefs.animations) return;
    celebSeqRef.current += 1;
    setCelebration({ id: celebSeqRef.current, tier, title, subtitle, quote: getStarkQuote(tier), xp, label });
  };

  const applyItemPatch = (item: StudyPackItem, patch: { status?: ItemStatus; confidence?: number | null; notes?: string }) => {
    if (item.source === "skill" && item.sheetKey) {
      onUpdateItem(item.sheetKey, item.itemId, patch);
    } else if (item.source === "lld") {
      const p: Partial<LldProblem> = {};
      if (patch.status !== undefined) p.status = patch.status;
      if (patch.notes !== undefined) p.notes = patch.notes;
      onUpdateLld(item.itemId, p);
    } else if (item.source === "project") {
      const p: Partial<ProjectTask> = {};
      if (patch.status !== undefined) p.status = patch.status;
      if (patch.notes !== undefined) p.notes = patch.notes;
      onUpdateProject(item.itemId, p);
    } else if (item.source === "star") {
      const p: Partial<StarStory> = {};
      if (patch.status !== undefined) p.rehearsed = patch.status === "Completed";
      if (patch.notes !== undefined) p.notes = patch.notes;
      onUpdateStar(item.itemId, p);
    } else if (item.source === "action") {
      if (patch.status !== undefined) onUpdateWeek(item.targetWeek, { status: patch.status });
    }
  };

  const handleUpdatePackItem = (item: StudyPackItem, patch: { status?: ItemStatus; confidence?: number | null; notes?: string }) => {
    const completing = patch.status === "Completed" && item.status !== "Completed";
    applyItemPatch(item, patch);
    if (completing && currentPlan) {
      const rem = currentPlan.items.filter((i) => i.uid !== item.uid && i.status !== "Completed").length;
      const otherWkIncomplete = weekDays.filter((d) => d.day !== currentPlan.day && d.completedItems < d.totalItems).length;
      if (rem === 0 && otherWkIncomplete === 0) {
        fireCelebration("week", `WEEK ${String(currentPlan.week).padStart(2, "0")} CLEARED`, currentPlan.weekTheme, 1000, "MARK 85 // WEEK COMPLETE");
      } else if (rem === 0) {
        fireCelebration("day", `Day ${currentPlan.day} Complete`, currentPlan.weekTheme, 350, "DAILY PROTOCOL COMPLETE");
      } else {
        const xp = item.lane === "concept" || item.source === "lld" ? 150 : 100;
        fireCelebration("task", "MISSION ACCOMPLISHED", item.sheetLabel, xp);
      }
    }
  };

  const handleToggleDay = (dayPlan: typeof currentPlan) => {
    if (!dayPlan) return;
    const allDone = dayPlan.totalItems > 0 && dayPlan.completedItems === dayPlan.totalItems;
    const target: ItemStatus = allDone ? "Not Started" : "Completed";
    for (const it of dayPlan.items) {
      if (it.status !== target) applyItemPatch(it, { status: target });
    }
    if (!allDone) {
      const otherWkIncomplete = plans.filter((d) => d.week === dayPlan.week && d.day !== dayPlan.day && d.completedItems < d.totalItems).length;
      if (otherWkIncomplete === 0) {
        fireCelebration("week", `WEEK ${String(dayPlan.week).padStart(2, "0")} CLEARED`, dayPlan.weekTheme, 1000, "MARK 85 // WEEK COMPLETE");
      } else {
        fireCelebration("day", `Day ${dayPlan.day} Complete`, dayPlan.weekTheme, 350, "DAILY PROTOCOL COMPLETE");
      }
    }
  };

  const phaseOptions = useMemo(
    () => ["All", ...Array.from(new Set(metrics.weekStats.map((w) => w.phase)))],
    [metrics.weekStats]
  );

  const visibleWeeks = useMemo(
    () => metrics.weekStats.filter((w) => phaseFilter === "All" || w.phase === phaseFilter),
    [metrics.weekStats, phaseFilter]
  );

  const activeWeekDetail = activeWeekNum ? metrics.weekStats.find((w) => w.week === activeWeekNum) ?? null : null;
  const activeScorecard = activeWeekNum ? metrics.scorecardComputed.find((r) => r.week === activeWeekNum) ?? null : null;

  const laneColor = (lane: StudyLane) =>
    lane === "revisit" ? "#e23636" : lane === "concept" ? "#d4af37" : lane === "dsa" ? "#20b476" : lane === "career" ? "#5b9dff" : "#f97316";

  const dayAllDone = currentPlan ? currentPlan.totalItems > 0 && currentPlan.completedItems === currentPlan.totalItems : false;

  return (
    <div className="mh-root">
      {/* Compact Sticky Stark Top Bar */}
      <header className="mh-top">
        <div className="mh-brand">
          <span className="mh-core-dot" aria-hidden="true" />
          <div>
            <div className="mh-brand-name">SWITCH GOAL</div>
            <div className="mh-brand-sub mono">
              {tab === "skills" && currentPlan
                ? `W${String(currentPlan.week).padStart(2, "0")} · DAY ${String(currentPlan.day).padStart(2, "0")}`
                : `${Math.round(metrics.overallProgress * 100)}% OVERALL · 16 WKS`}
            </div>
          </div>
        </div>

        <div className="mh-top-actions">
          <span className="mh-xp mono">{totalXp.toLocaleString()} XP</span>
          <button
            type="button"
            className={`mh-icon-btn${fxPrefs.sound ? " on" : ""}`}
            aria-label="Toggle sound"
            onClick={() => toggleFx("sound")}
          >
            {fxPrefs.sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
          <button
            type="button"
            className={`mh-icon-btn${fxPrefs.animations ? " on" : ""}`}
            aria-label="Toggle animations"
            onClick={() => toggleFx("animations")}
          >
            {fxPrefs.animations ? <Zap size={15} /> : <ZapOff size={15} />}
          </button>
          <button
            type="button"
            className="mh-icon-btn"
            aria-label="Backup JSON"
            onClick={() => exportStateAsJson(state)}
          >
            <Download size={15} />
          </button>
        </div>
      </header>

      {/* Main Mobile Screen Content (ONLY Skills & Plan!) */}
      <main className="mh-body">
        {tab === "skills" && currentPlan && (
          <div key={`mh-skills-${currentPlan.day}`} className="view-stage">
            {/* Compact Mission Progress Card */}
            <section className="mh-hero-card">
              <div className="mh-hero-row">
                <div>
                  <div className="mh-kicker mono">
                    WEEK {String(currentPlan.week).padStart(2, "0")} · {currentPlan.phase.replace(/^\d+\.\s*/, "")}
                  </div>
                  <h1 className="mh-day-title">
                    DAY {String(currentPlan.day).padStart(2, "0")}
                    <span> / {plans.length}</span>
                  </h1>
                  <div className="mh-theme">{currentPlan.weekTheme}</div>
                </div>
                <div className="mh-pct-ring">
                  <svg viewBox="0 0 64 64">
                    <circle cx="32" cy="32" r="27" fill="none" stroke="#222838" strokeWidth="5" />
                    <circle
                      cx="32"
                      cy="32"
                      r="27"
                      fill="none"
                      stroke={currentPlan.completionPct >= 85 ? "#20b476" : currentPlan.mode === "recovery" ? "#e23636" : "#38bdf8"}
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 27}
                      strokeDashoffset={2 * Math.PI * 27 * (1 - currentPlan.completionPct / 100)}
                      transform="rotate(-90 32 32)"
                      style={{ transition: "stroke-dashoffset 0.45s cubic-bezier(0.16, 1, 0.3, 1)" }}
                    />
                  </svg>
                  <span className="mono">{currentPlan.completionPct}%</span>
                </div>
              </div>

              <div className="mh-hero-meta mono">
                <span>{currentPlan.completedItems}/{currentPlan.totalItems} tasks</span>
                <span>·</span>
                <span>{formatHrs(currentPlan.completedHrs)} / {formatHrs(currentPlan.plannedHrs)}</span>
                <span className={`mh-mode-tag ${currentPlan.mode}`}>
                  {currentPlan.mode === "on-track" ? "ON TRACK" : currentPlan.mode === "adapted" ? "ADAPTED" : currentPlan.mode === "recovery" ? "RECOVERY" : "BASE"}
                </span>
              </div>

              {/* Action row: Prev | Tick Day Complete | Next */}
              <div className="mh-day-actions">
                <button
                  type="button"
                  className="mh-nav-step"
                  disabled={currentPlan.day <= 1}
                  onClick={() => setSelectedDay(Math.max(1, currentPlan.day - 1))}
                  aria-label="Previous day"
                >
                  <ChevronLeft size={16} />
                </button>

                <button
                  type="button"
                  className={`mh-complete-day-btn${dayAllDone ? " done" : ""}`}
                  onClick={() => handleToggleDay(currentPlan)}
                >
                  <span className="mh-cb-square">{dayAllDone && <Check size={12} strokeWidth={3} />}</span>
                  <span>{dayAllDone ? `Day ${currentPlan.day} Cleared` : `Complete Day ${currentPlan.day}`}</span>
                </button>

                <button
                  type="button"
                  className="mh-nav-step"
                  disabled={currentPlan.day >= plans.length}
                  onClick={() => setSelectedDay(Math.min(plans.length, currentPlan.day + 1))}
                  aria-label="Next day"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </section>

            {/* Horizontal Swipe Day Strip */}
            <div ref={dayStripRef} className="mh-day-strip" role="list" aria-label="Days in week">
              {weekDays.map((wd) => {
                const active = wd.day === currentPlan.day;
                const done = wd.totalItems > 0 && wd.completedItems === wd.totalItems;
                return (
                  <button
                    key={wd.day}
                    type="button"
                    data-active={active}
                    className={`mh-day-chip${active ? " active" : done ? " done" : wd.mode === "recovery" ? " recovery" : wd.completionPct > 0 ? " partial" : ""}`}
                    onClick={() => setSelectedDay(wd.day)}
                  >
                    <span className="mono" style={{ fontSize: 11, fontWeight: 800 }}>D{wd.day}</span>
                    <span className="mono" style={{ fontSize: 9.5 }}>{done ? "✓" : `${wd.completionPct}%`}</span>
                  </button>
                );
              })}
            </div>

            {/* Compact Single-Row Focus Timer + Daily Goal + Syllabus Button */}
            <div className="mh-util-row">
              <div className="mh-timer-pill">
                {timerRunning && <span className="timer-live-dot" aria-hidden="true" />}
                <span className="mono" style={{ fontSize: 13, fontWeight: 800 }}>{fmtClock(timerSecs)}</span>
                <button type="button" className="mh-tiny-btn" onClick={() => setTimerRunning((v) => !v)} aria-label="Start or pause timer">
                  {timerRunning ? <Pause size={12} /> : <Play size={12} />}
                </button>
                <button type="button" className="mh-tiny-btn" onClick={() => { setTimerRunning(false); setTimerSecs(timerPreset * 60); }} aria-label="Reset timer">
                  <RotateCcw size={11} />
                </button>
                <button
                  type="button"
                  className="mh-tiny-btn mono"
                  onClick={() => {
                    const next = timerPreset === 45 ? 60 : timerPreset === 60 ? 25 : 45;
                    setTimerPreset(next);
                    setTimerRunning(false);
                    setTimerSecs(next * 60);
                  }}
                >
                  {timerPreset}m
                </button>
              </div>

              <button type="button" className="mh-util-btn mono" onClick={() => setDailyHours((h) => (h === 3 ? 4 : h === 4 ? 2 : 3))}>
                {dailyHours}h/day
              </button>

              <button type="button" className="mh-util-btn mono" onClick={() => setSyllabusOpen(true)}>
                <BookOpen size={12} /> Syllabus
              </button>
            </div>

            {/* One-tap Lane Filter Chips */}
            <div className="mh-chip-scroll">
              {LANE_FILTERS.map((lf) => {
                const count = lf.id === "all" ? currentPlan.items.length : currentPlan.items.filter((i) => i.lane === lf.id).length;
                if (lf.id !== "all" && count === 0) return null;
                return (
                  <button
                    key={lf.id}
                    type="button"
                    className={`mh-filter-chip${laneFilter === lf.id ? " active" : ""}`}
                    onClick={() => setLaneFilter(lf.id)}
                  >
                    {lf.label} <span>{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Clean Stacked Mission Cards */}
            <div className="mh-card-list">
              {visibleItems.map((item) => {
                const done = item.status === "Completed";
                return (
                  <div key={item.uid} className={`mh-task-card${done ? " done" : ""}`}>
                    <button
                      type="button"
                      className={`mh-task-check${done ? " checked" : ""}`}
                      aria-label={done ? "Mark not started" : "Mark completed"}
                      onClick={() => handleUpdatePackItem(item, { status: done ? "Not Started" : "Completed" })}
                    >
                      {done && <Check size={16} strokeWidth={3} />}
                    </button>

                    <button
                      type="button"
                      className="mh-task-body"
                      onClick={() => {
                        setDrawerTab("study");
                        setActiveCardUid(item.uid);
                      }}
                    >
                      <div className="mh-task-meta mono">
                        <span className="mh-lane-dot" style={{ background: laneColor(item.lane) }} />
                        <span>{item.sheetLabel}</span>
                        <span>· {formatHrs(item.estHrs)}</span>
                        {item.isCarryOver && <span className="mh-tag gold">D{item.originDay}</span>}
                        {item.isRevisit && <span className="mh-tag red">REV</span>}
                      </div>
                      <div className="mh-task-title" style={{ textDecoration: done ? "line-through" : "none" }}>
                        {item.title}
                      </div>
                      <div className="mh-task-sub">
                        {item.subtitle}
                        {item.confidence !== null && item.confidence !== undefined && (
                          <span className={`mh-conf-pill${item.confidence <= 2 ? " low" : ""}`}>
                            ★ {item.confidence}/5
                          </span>
                        )}
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Compact Next Day Prompt */}
            {nextPlan && (
              <button
                type="button"
                className="mh-next-banner"
                onClick={() => {
                  setSelectedDay(nextPlan.day);
                  setLaneFilter("all");
                }}
              >
                <div>
                  <div className="mono mh-kicker" style={{ marginBottom: 2 }}>
                    NEXT · {nextPlan.mode.toUpperCase()}
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>
                    Day {nextPlan.day} ({nextPlan.totalItems} tasks · {formatHrs(nextPlan.plannedHrs)})
                  </div>
                </div>
                <ArrowRight size={18} />
              </button>
            )}
          </div>
        )}

        {/* ================= MOBILE TAB 2: 16-WEEK PLAN ================= */}
        {tab === "plan" && (
          <div className="view-stage">
            <section className="mh-hero-card">
              <div className="mh-kicker mono">16-WEEK MISSION TIMELINE</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                <h1 className="mh-day-title">{Math.round(metrics.overallProgress * 100)}% DONE</h1>
                <span className="mono" style={{ fontSize: 12, color: "#9aa2b2" }}>
                  {metrics.daysToOffer}d to offer
                </span>
              </div>
              <div className="bar-track" style={{ marginTop: 10, height: 8 }}>
                <div className="bar-fill" style={{ width: `${Math.round(metrics.overallProgress * 100)}%`, background: "#38bdf8" }} />
              </div>
              <div className="mh-hero-meta mono" style={{ marginTop: 10 }}>
                <span>{metrics.planTotalDone}/{metrics.planTotalItems} core</span>
                <span>·</span>
                <span>{metrics.hoursLogged.toFixed(1)} / {metrics.totalAvailableHrs}h logged</span>
              </div>
            </section>

            {/* Phase Filter Pills */}
            <div className="mh-chip-scroll">
              {phaseOptions.map((ph) => (
                <button
                  key={ph}
                  type="button"
                  className={`mh-filter-chip${phaseFilter === ph ? " active" : ""}`}
                  onClick={() => setPhaseFilter(ph)}
                >
                  {ph === "All" ? "All 16" : ph.replace(/^\d+\.\s*/, "")}
                </button>
              ))}
            </div>

            {/* Vertical Mission Weeks */}
            <div className="mh-card-list">
              {visibleWeeks.map((wk) => {
                const isCurr = metrics.currentWeek === wk.week;
                const pct = Math.round(wk.pct * 100);
                return (
                  <button
                    key={wk.week}
                    type="button"
                    className={`mh-week-card${isCurr ? " current" : ""}${wk.status === "Completed" ? " done" : ""}`}
                    onClick={() => setActiveWeekNum(wk.week)}
                  >
                    <div className="mh-week-top">
                      <span className="mono mh-week-num">W{String(wk.week).padStart(2, "0")}</span>
                      <span className="mono" style={{ fontSize: 10.5, color: "#9aa2b2" }}>
                        {formatShortDate(wk.start)}
                      </span>
                      <span className={`mh-mode-tag ${wk.status === "Completed" ? "on-track" : wk.status === "In Progress" ? "adapted" : "planned"}`}>
                        {wk.status === "Completed" ? "DONE" : wk.status === "In Progress" ? "ACTIVE" : `${pct}%`}
                      </span>
                    </div>
                    <div className="mh-week-title">{wk.theme}</div>
                    <div className="mh-week-foot">
                      <div className="bar-track" style={{ flex: 1 }}>
                        <div
                          className="bar-fill"
                          style={{ width: `${pct}%`, background: wk.status === "Completed" ? "#20b476" : "#e23636" }}
                        />
                      </div>
                      <span className="mono" style={{ fontSize: 10.5, color: "#9aa2b2", whiteSpace: "nowrap" }}>
                        {wk.done}/{wk.due}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Fixed Bottom Thumb Tab Bar (ONLY Skills & Plan!) */}
      <nav className="mh-bottom-nav" aria-label="Mobile navigation">
        <button
          type="button"
          className={`mh-nav-tab${tab === "skills" ? " active" : ""}`}
          onClick={() => setTab("skills")}
        >
          <Layers size={19} />
          <span>Skills</span>
        </button>
        <button
          type="button"
          className={`mh-nav-tab${tab === "plan" ? " active" : ""}`}
          onClick={() => setTab("plan")}
        >
          <CalendarRange size={19} />
          <span>Plan</span>
        </button>
      </nav>

      {/* ================= BOTTOM SHEET: TASK STUDY DRAWER ================= */}
      {activeCard && (
        <div className="mh-sheet-backdrop" onClick={() => setActiveCardUid(null)}>
          <div className="mh-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mh-sheet-handle" />
            <div className="mh-sheet-head">
              <div style={{ minWidth: 0 }}>
                <div className="mono mh-kicker">{activeCard.sheetLabel} · {formatHrs(activeCard.estHrs)}</div>
                <h2 className="mh-sheet-title">{activeCard.title}</h2>
              </div>
              <button type="button" className="mh-icon-btn" onClick={() => setActiveCardUid(null)} aria-label="Close">
                <X size={17} />
              </button>
            </div>

            {/* Big Touch Status Controls */}
            <div className="mh-status-row">
              {(["Not Started", "In Progress", "Completed"] as ItemStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`mh-status-pill${activeCard.status === st ? ` active ${st === "Completed" ? "done" : st === "In Progress" ? "prog" : ""}` : ""}`}
                  onClick={() => handleUpdatePackItem(activeCard, { status: st })}
                >
                  {st === "Not Started" ? "Todo" : st === "In Progress" ? "Doing" : "Done"}
                </button>
              ))}
            </div>

            {/* Confidence Tap Bar (1-5) */}
            {activeCard.source === "skill" && (
              <div className="mh-conf-strip">
                <span className="mono" style={{ fontSize: 10.5, color: "#9aa2b2" }}>Confidence</span>
                <div style={{ display: "flex", gap: 6 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`mh-conf-touch${activeCard.confidence === n ? (n <= 2 ? " low" : " active") : ""}`}
                      onClick={() => handleUpdatePackItem(activeCard, { confidence: activeCard.confidence === n ? null : n })}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Inner Content Tabs */}
            <div className="mh-drawer-tabs">
              {([
                ["study", "Study"],
                ["qa", "Q&A"],
                ["tasks", "Practice"],
                ["notes", "Notes"],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={drawerTab === id ? "active" : ""}
                  onClick={() => setDrawerTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mh-sheet-scroll">
              {drawerTab === "study" && (
                <p className="detail-pre">
                  {activeCard.subtopics || activeCard.approach || activeCard.subtitle || "Focus on understanding the core concept and writing one small working example."}
                </p>
              )}
              {drawerTab === "qa" && (
                <p className="detail-pre">
                  {activeCard.interviewQuestions || "Explain how it works, edge cases, and production trade-offs aloud in 2 minutes."}
                </p>
              )}
              {drawerTab === "tasks" && (
                <p className="detail-pre">
                  {activeCard.practiceTasks || activeCard.approach || "Implement a minimal working example and record notes."}
                </p>
              )}
              {drawerTab === "notes" && (
                <div>
                  <textarea
                    rows={5}
                    className="textarea-ed"
                    value={activeCard.notes}
                    placeholder="Jot key takeaways, links, or doubts (auto-saved)..."
                    onChange={(e) => handleUpdatePackItem(activeCard, { notes: e.target.value })}
                  />
                  <a
                    href="https://recall-sunil4224.vercel.app/"
                    target="_blank"
                    rel="noreferrer"
                    className="btn-outline"
                    style={{ marginTop: 12, width: "100%", justifyContent: "center" }}
                  >
                    Open Recall Notes <ExternalLink size={13} />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= BOTTOM SHEET: WEEK SYLLABUS ================= */}
      {syllabusOpen && currentPlan?.weekMeta && (
        <div className="mh-sheet-backdrop" onClick={() => setSyllabusOpen(false)}>
          <div className="mh-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mh-sheet-handle" />
            <div className="mh-sheet-head">
              <div>
                <div className="mono mh-kicker">WEEK {currentPlan.week} SYLLABUS</div>
                <h2 className="mh-sheet-title">{currentPlan.weekTheme}</h2>
              </div>
              <button type="button" className="mh-icon-btn" onClick={() => setSyllabusOpen(false)} aria-label="Close">
                <X size={17} />
              </button>
            </div>
            <div className="mh-sheet-scroll" style={{ display: "grid", gap: 14 }}>
              <div><div className="detail-label">Learn</div><p className="detail-pre">{currentPlan.weekMeta.learn}</p></div>
              <div><div className="detail-label">Build</div><p className="detail-pre">{currentPlan.weekMeta.build}</p></div>
              <div><div className="detail-label">Practice</div><p className="detail-pre">{currentPlan.weekMeta.practice}</p></div>
              <div><div className="detail-label">Checkpoint</div><p className="detail-pre">{currentPlan.weekMeta.checkpoint}</p></div>
              {currentPlan.weekResources.length > 0 && (
                <div>
                  <div className="detail-label">Resources</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {currentPlan.weekResources.slice(0, 6).map((r) =>
                      r.url ? (
                        <a key={r.id} href={r.url} target="_blank" rel="noreferrer" className="badge badge-stretch" style={{ display: "inline-flex", gap: 4, alignItems: "center", textTransform: "none" }}>
                          {r.resource.split(" (")[0].slice(0, 22)} <ExternalLink size={10} />
                        </a>
                      ) : null
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= BOTTOM SHEET: PLAN WEEK DETAIL ================= */}
      {activeWeekDetail && (
        <div className="mh-sheet-backdrop" onClick={() => setActiveWeekNum(null)}>
          <div className="mh-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mh-sheet-handle" />
            <div className="mh-sheet-head">
              <div>
                <div className="mono mh-kicker">WEEK {activeWeekDetail.week} · {activeWeekDetail.phase}</div>
                <h2 className="mh-sheet-title">{activeWeekDetail.theme}</h2>
              </div>
              <button type="button" className="mh-icon-btn" onClick={() => setActiveWeekNum(null)} aria-label="Close">
                <X size={17} />
              </button>
            </div>

            <div className="mh-status-row">
              {(["Not Started", "In Progress", "Completed"] as ItemStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`mh-status-pill${activeWeekDetail.status === st ? ` active ${st === "Completed" ? "done" : st === "In Progress" ? "prog" : ""}` : ""}`}
                  onClick={() => onUpdateWeek(activeWeekDetail.week, { status: st })}
                >
                  {st === "Not Started" ? "Todo" : st === "In Progress" ? "Active" : "Done"}
                </button>
              ))}
            </div>

            {activeScorecard && (
              <div className="mh-conf-strip">
                <span className="mono" style={{ fontSize: 11, color: "#9aa2b2" }}>
                  Hours logged: <strong style={{ color: "#f2f4f8" }}>{Number(activeScorecard.actualHrs) || 0}</strong> / {activeScorecard.plannedHrs}h
                </span>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className="mh-conf-touch"
                    onClick={() => onUpdateScorecard(activeWeekDetail.week, { actualHrs: Math.max(0, (Number(activeScorecard.actualHrs) || 0) - 0.5) })}
                  >
                    -
                  </button>
                  <button
                    type="button"
                    className="mh-conf-touch active"
                    onClick={() => onUpdateScorecard(activeWeekDetail.week, { actualHrs: (Number(activeScorecard.actualHrs) || 0) + 0.5 })}
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <div className="mh-sheet-scroll" style={{ display: "grid", gap: 12 }}>
              <div><div className="detail-label">Learn</div><p className="detail-pre">{activeWeekDetail.learn}</p></div>
              <div><div className="detail-label">Build</div><p className="detail-pre">{activeWeekDetail.build}</p></div>
              <div><div className="detail-label">Practice</div><p className="detail-pre">{activeWeekDetail.practice}</p></div>
              <div><div className="detail-label">Interview Action</div><p className="detail-pre">{activeWeekDetail.interviewActions}</p></div>
              <div><div className="detail-label">Exit Checkpoint</div><p className="detail-pre">{activeWeekDetail.checkpoint}</p></div>
            </div>

            <button
              type="button"
              className="btn-ink"
              style={{ width: "100%", justifyContent: "center", marginTop: 12 }}
              onClick={() => {
                const firstDay = plans.find((p) => p.week === activeWeekDetail.week);
                if (firstDay) setSelectedDay(firstDay.day);
                setActiveWeekNum(null);
                setTab("skills");
              }}
            >
              Study Week {activeWeekDetail.week} in Skills <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      <ArcReactorOverlay event={celebration} animationsEnabled={fxPrefs.animations} onClose={() => setCelebration(null)} />
    </div>
  );
}
