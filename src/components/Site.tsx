"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownRight, Download, ExternalLink, Pause, Play, RotateCcw, Search, Upload } from "lucide-react";
import { SITE, type Site as SiteData } from "@/data/site";
import { FONTS } from "@/data/fonts";
import type {
  ActiveTab,
  // ApplicationEntry,
  ItemStatus,
  LldProblem,
  // MockInterview,
  // OfferSlot,
  ProjectTask,
  // ResourceItem,
  SkillItem,
  StarStory,
  // TargetCompany,
  TrackerSettings,
  TrackerState,
  WeeklyScorecardRow,
} from "@/data/types";
import {
  exportStateAsJson,
  getBaselineState,
  importStateFromFile,
  loadLastSaved,
  loadTrackerState,
  resetTrackerState,
  saveTrackerState,
} from "@/lib/store";
import { computeOverviewMetrics, formatShortDate } from "@/lib/calculations";
import { PendulumHero } from "@/components/PendulumHero";
import { DemoTools } from "@/components/DemoTools";
import { OverviewView } from "@/components/OverviewView";
import { PlanView } from "@/components/PlanView";
import { SkillsView } from "@/components/SkillsView";
import { PracticeView } from "@/components/PracticeView";
// Hidden for now — uncomment to restore Research & Pipeline tabs
// import { ResearchView } from "@/components/ResearchView";
// import { PipelineView } from "@/components/PipelineView";
import { MobileHud } from "@/components/MobileHud";

// MCU / Marvel tactical dot colors matching the floating pill navbar
const NAV_ITEMS: { id: ActiveTab; label: string; chip: string }[] = [
  { id: "overview", label: "Overview", chip: "#f2f4f8" },
  { id: "plan", label: "Plan", chip: "#e23636" },
  { id: "skills", label: "Skills", chip: "#d4af37" },
  { id: "practice", label: "Practice", chip: "#9aa2b2" },
  // Hidden for now — uncomment to restore Research & Pipeline tabs
  // { id: "research", label: "Research", chip: "#20b476" },
  // { id: "pipeline", label: "Pipeline", chip: "#5b9dff" },
];

export function Site() {
  const [site, setSite] = useState<SiteData>(SITE);
  const [paused, setPaused] = useState(false);
  const [state, setState] = useState<TrackerState>(() => getBaselineState());
  const [hydrated, setHydrated] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [mobileNav, setMobileNav] = useState<"home" | "skills" | "plan">("home");
  const [mobileSection, setMobileSection] = useState<"skills" | "plan">("skills");
  const [selectedSkillKey, setSelectedSkillKey] = useState<string>("1_Java_Core");
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const wsMainRef = useRef<HTMLDivElement>(null);
  const navRowRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  };

  const handleExport = () => {
    exportStateAsJson(state);
    showToast("Backup downloaded as JSON");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const next = await importStateFromFile(file);
      setState(next);
      setLastSaved(loadLastSaved());
      showToast("Backup restored — all ticks & notes loaded");
    } catch {
      showToast("Could not read file — pick a valid Switch Goal JSON backup");
    }
  };

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const loaded = loadTrackerState();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(loaded);
    setLastSaved(loadLastSaved());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) {
      const stamp = saveTrackerState(state);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stamp) setLastSaved(stamp);
    }
  }, [state, hydrated]);

  useEffect(() => {
    if (!hydrated || !isMobile) return;
    const onScroll = () => {
      const ws = workspaceRef.current;
      if (!ws) return;
      const top = ws.getBoundingClientRect().top;
      setMobileNav(top <= 120 ? mobileSection : "home");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [hydrated, isMobile, mobileSection]);
  useEffect(() => {
    const r = navRowRef.current;
    const b = r?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (r && b) r.scrollTo({ left: b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
  }, [activeTab]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        workspaceRef.current?.scrollIntoView({ behavior: "smooth" });
        setTimeout(() => searchInputRef.current?.focus(), 200);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const metrics = useMemo(() => computeOverviewMetrics(state), [state]);

  const scrollToWorkspace = (tab?: ActiveTab, skillKey?: string) => {
    if (tab) setActiveTab(tab);
    if (skillKey) setSelectedSkillKey(skillKey);
    const target = tab && tab !== "overview" ? wsMainRef.current : workspaceRef.current;
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleHeroLink = (href: string) => {
    if (href.startsWith("#skills/")) scrollToWorkspace("skills", href.replace("#skills/", ""));
    // else if (href === "#pipeline") scrollToWorkspace("pipeline");
    else scrollToWorkspace("overview");
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits: { id: string; kind: string; title: string; subtitle: string; onPick: () => void }[] = [];
    for (const sk of state.skills) {
      for (const item of sk.items) {
        if (`${item.title} ${item.subtopics ?? ""} ${item.category ?? ""} ${item.approach ?? ""}`.toLowerCase().includes(q)) {
          hits.push({
            id: item.id,
            kind: sk.name.split(" (")[0],
            title: item.title,
            subtitle: `${item.tier} · ${item.status}${item.targetWeek ? ` · W${item.targetWeek}` : ""}`,
            onPick: () => { setSelectedSkillKey(sk.key); setActiveTab("skills"); setSearchQuery(""); },
          });
          if (hits.length >= 24) return hits;
        }
      }
    }
    for (const p of state.lldProblems) {
      if (`${p.problem} ${p.concepts}`.toLowerCase().includes(q)) {
        hits.push({
          id: p.id, kind: "LLD", title: p.problem, subtitle: `${p.reportedWhere} · ${p.status}`,
          onPick: () => { setActiveTab("practice"); setSearchQuery(""); },
        });
      }
    }
    for (const t of state.projectTasks) {
      if (`${t.task} ${t.category}`.toLowerCase().includes(q)) {
        hits.push({
          id: t.id, kind: "Project", title: t.task, subtitle: `${t.category} · W${t.week}`,
          onPick: () => { setActiveTab("practice"); setSearchQuery(""); },
        });
      }
    }
    // Hidden for now while Pipeline tab is commented out
    // for (const c of state.targetCompanies) {
    //   if (`${c.company} ${c.city} ${c.hiringNote}`.toLowerCase().includes(q)) {
    //     hits.push({
    //       id: c.id, kind: "Company", title: c.company, subtitle: `${c.city} · Tier ${c.tier}`,
    //       onPick: () => { setActiveTab("pipeline"); setSearchQuery(""); },
    //     });
    //   }
    // }
    return hits.slice(0, 24);
  }, [searchQuery, state]);

  // State updaters
  const updateSettings = (patch: Partial<TrackerSettings>) =>
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  const updateWeek = (week: number, patch: { status?: ItemStatus; rating?: number | null }) =>
    setState((prev) => ({ ...prev, weeks: prev.weeks.map((w) => (w.week === week ? { ...w, ...patch } : w)) }));
  const updateScorecard = (week: number, patch: Partial<WeeklyScorecardRow>) =>
    setState((prev) => ({ ...prev, scorecard: prev.scorecard.map((r) => (r.week === week ? { ...r, ...patch } : r)) }));
  const updateSkillItem = (skillKey: string, itemId: string, patch: Partial<SkillItem>) =>
    setState((prev) => ({
      ...prev,
      skills: prev.skills.map((sk) =>
        sk.key === skillKey ? { ...sk, items: sk.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)) } : sk
      ),
    }));
  const updateLld = (id: string, patch: Partial<LldProblem>) =>
    setState((prev) => ({ ...prev, lldProblems: prev.lldProblems.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  const updateProject = (id: string, patch: Partial<ProjectTask>) =>
    setState((prev) => ({ ...prev, projectTasks: prev.projectTasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  // Hidden for now — uncomment alongside ResearchView / PipelineView
  // const updateResource = (id: string, patch: Partial<ResourceItem>) =>
  //   setState((prev) => ({ ...prev, resources: prev.resources.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  // const updateCompany = (id: string, patch: Partial<TargetCompany>) =>
  //   setState((prev) => ({ ...prev, targetCompanies: prev.targetCompanies.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  // const addApplication = (entry: ApplicationEntry) =>
  //   setState((prev) => ({ ...prev, applications: [...prev.applications, entry] }));
  // const updateApplication = (id: string, patch: Partial<ApplicationEntry>) =>
  //   setState((prev) => ({ ...prev, applications: prev.applications.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));
  // const deleteApplication = (id: string) =>
  //   setState((prev) => ({ ...prev, applications: prev.applications.filter((a) => a.id !== id) }));
  // const addMock = (entry: MockInterview) =>
  //   setState((prev) => ({ ...prev, mockInterviews: [...prev.mockInterviews, entry] }));
  // const updateMock = (id: string, patch: Partial<MockInterview>) =>
  //   setState((prev) => ({ ...prev, mockInterviews: prev.mockInterviews.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));
  // const deleteMock = (id: string) =>
  //   setState((prev) => ({ ...prev, mockInterviews: prev.mockInterviews.filter((m) => m.id !== id) }));
  const updateStar = (id: string, patch: Partial<StarStory>) =>
    setState((prev) => ({ ...prev, starStories: prev.starStories.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  // const updateOffer = (id: string, patch: Partial<OfferSlot>) =>
  //   setState((prev) => ({
  //     ...prev,
  //     offerCompare: {
  //       ...prev.offerCompare,
  //       offers: prev.offerCompare.offers.map((o) => (o.id === id ? { ...o, ...patch } : o)),
  //     },
  //   }));
  // const updateCriterionWeight = (key: string, weight: number) =>
  //   setState((prev) => ({
  //     ...prev,
  //     offerCompare: {
  //       ...prev.offerCompare,
  //       criteria: prev.offerCompare.criteria.map((c) => (c.key === key ? { ...c, weight } : c)),
  //     },
  //   }));

  const handleReset = () => {
    if (window.confirm("Reset all progress back to the original Excel baseline?")) {
      setState(resetTrackerState());
      showToast("Reset to Excel baseline");
    }
  };

  const { brand, brandSub, cta, tagline, link, font, questions, answer, answerLink, colors, wipe, speed, tileScale, letters, logo, uppercase } = site;
  const hero = { questions, answer, answerLink, colors, wipe, speed: paused ? 0 : speed, tileScale, letters, logo, uppercase };
  const c = hero.colors;
  const vars = { "--bg": c.bg, "--ink": c.ink, "--paper": c.paper, "--tile": c.tile, "--pd-font": FONTS[font].css } as React.CSSProperties;

  if (hydrated && isMobile) {
    const goMobile = (dest: "home" | "skills" | "plan") => {
      setMobileNav(dest);
      if (dest === "home") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setMobileSection(dest);
        workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };

    return (
      <div className={`page${hero.wipe ? " wipe-on" : ""}`} style={vars}>
        {/* Mobile Fixed Navbar — matches desktop Switch Goal DNA: Home · Skills · Plan */}
        <header className="mnav" aria-label="Mobile navigation">
          <button
            type="button"
            className="mnav-mark"
            onClick={() => goMobile("home")}
          >
            <span className="mnav-dot" aria-hidden="true" />
            <span>{brand}</span>
            {brandSub ? <b>{brandSub}</b> : null}
          </button>

          <nav className="mnav-tabs" aria-label="Sections">
            {(["home", "skills", "plan"] as const).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={mobileNav === id}
                onClick={() => goMobile(id)}
              >
                {id === "home" ? "Home" : id === "skills" ? "Skills" : "Plan"}
              </button>
            ))}
            <a
              className="mnav-ext"
              href="https://speakreel.netlify.app/"
              target="_blank"
              rel="noreferrer"
              aria-label="Open SpeakReel"
            >
              <span className="mnav-ext-full">SpeakReel ↗</span>
              <span className="mnav-ext-short">Reel ↗</span>
            </a>
          </nav>
        </header>

        {/* Home Screen — exact swinging Pendulum hero kept on mobile */}
        <main id="top" className="mnav-hero">
          <PendulumHero
            {...hero}
            font={FONTS[font].css}
            tracking={FONTS[font].track}
            onHeadlineClick={() => goMobile("skills")}
          >
            <span className="tagline">{tagline}</span>
            <a
              className="site-link"
              href="#workspace"
              onClick={(e) => { e.preventDefault(); goMobile("skills"); }}
            >
              Open Skills &amp; Plan ↓
            </a>
          </PendulumHero>

          <div className="hero-controls">
            <button
              type="button"
              className="hero-ctrl-btn"
              aria-label={paused ? "Resume pendulum" : "Pause pendulum"}
              onClick={() => setPaused((v) => !v)}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
            <button
              type="button"
              className="hero-ctrl-btn"
              aria-label="Jump to Skills"
              onClick={() => goMobile("skills")}
            >
              <ArrowDownRight size={15} />
            </button>
          </div>
        </main>

        {/* Mobile Workspace — ONLY Skills & Plan */}
        <div id="workspace" ref={workspaceRef} className="mh-anchor">
          <MobileHud
            state={state}
            tab={mobileSection}
            onTabChange={(next) => { setMobileSection(next); setMobileNav(next); }}
            onUpdateItem={updateSkillItem}
            onUpdateLld={updateLld}
            onUpdateProject={updateProject}
            onUpdateStar={updateStar}
            onUpdateWeek={updateWeek}
            onUpdateScorecard={updateScorecard}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`page${hero.wipe ? " wipe-on" : ""}`} style={vars}>
      {/* Exact Maison Lune top bar */}
      <header className="top">
        <a
          className="mark"
          href="#top"
          onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}
        >
          <span className="dot" aria-hidden="true" />
          <span>{brand}</span>
          {brandSub ? <b>{brandSub}</b> : null}
        </a>
        <a
          className="talk"
          href={cta.href}
          onClick={(e) => { e.preventDefault(); scrollToWorkspace("overview"); }}
        >
          {cta.label}
        </a>
      </header>

      {/* EXACT floating pill navbar matching screenshot */}
      <nav className="demos" aria-label="Switch Goal navigation">
        <span>Switch to</span>
        <div ref={navRowRef}>
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={activeTab === item.id}
              onClick={() => scrollToWorkspace(item.id)}
              style={{ "--chip": item.chip } as React.CSSProperties}
            >
              {item.label}
            </button>
          ))}
          <span className="demos-sep" aria-hidden="true" />
          <a
            className="demos-ext"
            href="https://speakreel.netlify.app/"
            target="_blank"
            rel="noreferrer"
            style={{ "--chip": "#f97316" } as React.CSSProperties}
          >
            SpeakReel ↗
          </a>
        </div>
      </nav>

      {/* Exact Maison Lune swinging hero */}
      <main id="top" style={{ position: "relative" }}>
        <PendulumHero
          {...hero}
          font={FONTS[font].css}
          tracking={FONTS[font].track}
          onHeadlineClick={handleHeroLink}
        >
          <span className="tagline">{tagline}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
            <a
              className="site-link"
              href={link.href}
              onClick={(e) => { e.preventDefault(); scrollToWorkspace("overview"); }}
            >
              {link.label}
            </a>
            <span className="site-link" aria-hidden="true" style={{ opacity: 0.45 }}>·</span>
            <a
              className="site-link"
              href="https://recall-sunil4224.vercel.app/"
              target="_blank"
              rel="noreferrer"
            >
              Recall Notes ↗
            </a>
          </span>
        </PendulumHero>

        {/* Bottom-right pause + jump buttons matching screenshot */}
        <div className="hero-controls">
          <button
            type="button"
            className="hero-ctrl-btn"
            aria-label={paused ? "Resume pendulum" : "Pause pendulum"}
            title={paused ? "Resume swing" : "Pause swing"}
            onClick={() => setPaused((v) => !v)}
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
          <button
            type="button"
            className="hero-ctrl-btn"
            aria-label="Open tracker workspace"
            title="Scroll to tracker"
            onClick={() => scrollToWorkspace(activeTab)}
          >
            <ArrowDownRight size={16} />
          </button>
        </div>
      </main>

      {/* Full Switch Goal Workspace below the hero (all 36 Excel sheets) */}
      <div id="workspace" ref={workspaceRef} className="ws-root">
        <section className="dark-band">
          <div className="dark-band-inner">
            <div className="dark-top-grid">
              <div>
                <p className="dark-kicker">BACKEND DEVELOPER 2027 · 16-WEEK MASTERY PLAN</p>
                <h1 className="dark-headline">
                  A structured tracker built to <span className="serif-italic">land</span> the switch.
                </h1>
                <p className="dark-sub">
                  Java 21 · Spring Boot · PostgreSQL · Redis · Kafka · AWS · Docker/K8s · System Design. Target: GCC &amp; product companies in Hyderabad, Bengaluru, and Andhra Pradesh.
                </p>
              </div>
              <div>
                <div className="cli-box">
                  <code>
                    <span className="cli-prompt">$</span>
                    switch-goal --start {state.settings.startDate} --target {metrics.targetOfferDate}
                  </code>
                  <div style={{ display: "flex", gap: 6, flex: "none" }}>
                    <a
                      href="https://recall-sunil4224.vercel.app/"
                      target="_blank"
                      rel="noreferrer"
                      className="btn-ghost-dark"
                    >
                      Recall <ExternalLink size={11} />
                    </a>
                    <button type="button" className="btn-ghost-dark" onClick={handleExport}>
                      backup.json
                    </button>
                  </div>
                </div>
                <div className="search-bar-dark">
                  <Search size={15} color="#7e796f" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search 409 topics, DSA, LLD, project tasks, companies..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <span className="kbd-hint">/</span>
                </div>
                {searchResults.length > 0 && (
                  <div className="search-results-dark">
                    {searchResults.map((hit) => (
                      <button key={hit.id} type="button" className="search-result-row" onClick={hit.onPick}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>{hit.title}</div>
                          <div className="mono" style={{ fontSize: 11, color: "#8d887e" }}>{hit.subtitle}</div>
                        </div>
                        <span className="search-result-kind">{hit.kind}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="kpi-strip">
              <div className="kpi-cell">
                <div className="kpi-label">Overall Progress</div>
                <div className="kpi-value accent-ochre">{Math.round(metrics.overallProgress * 100)}%</div>
                <div className="kpi-sub">{metrics.planTotalDone} of {metrics.planTotalItems} core items</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Current Week</div>
                <div className="kpi-value">{metrics.currentWeek === 0 ? "Pre" : `W${metrics.currentWeek}/${state.settings.weeks}`}</div>
                <div className="kpi-sub">Starts {formatShortDate(state.settings.startDate)}</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Days to Offer</div>
                <div className="kpi-value">{metrics.daysToOffer}</div>
                <div className="kpi-sub">Target {formatShortDate(metrics.targetOfferDate)}</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Hours Logged</div>
                <div className="kpi-value">{metrics.hoursLogged.toFixed(1)}</div>
                <div className="kpi-sub">of {metrics.totalAvailableHrs} avail ({state.settings.hoursPerWeek}/wk)</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Apps · Int · Offer</div>
                <div className="kpi-value">{metrics.counts.appsCount}·{metrics.counts.interviewsCount}·{metrics.counts.offersCount}</div>
                <div className="kpi-sub">Mocks: {metrics.counts.mocksDone} · STAR: {metrics.counts.starsReady}/8</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Revisit (Conf ≤ 2)</div>
                <div className={`kpi-value ${metrics.counts.topicsToRevisit > 0 ? "accent-crimson" : ""}`}>
                  {metrics.counts.topicsToRevisit}
                </div>
                <div className="kpi-sub">Rate 1–5 as you finish</div>
              </div>
            </div>
          </div>
        </section>

        <div ref={wsMainRef} className="ws-main">
          <div className="ws-toolbar">
            <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
              <span className="save-dot" aria-hidden="true" />
              ACTIVE: <strong style={{ color: "var(--ink)", textTransform: "uppercase" }}>{activeTab}</strong> ·{" "}
              {lastSaved ? `Saved ${lastSaved} (this browser)` : "Auto-saves in this browser"}
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <a
                href="https://recall-sunil4224.vercel.app/"
                target="_blank"
                rel="noreferrer"
                className="btn-ink"
              >
                <ExternalLink size={13} /> Recall Notes
              </a>
              <button type="button" className="btn-outline" onClick={handleExport}>
                <Download size={13} /> Export JSON
              </button>
              <button type="button" className="btn-outline" onClick={() => fileInputRef.current?.click()}>
                <Upload size={13} /> Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={handleImport}
              />
              <button type="button" className="btn-outline" onClick={handleReset}>
                <RotateCcw size={13} /> Reset
              </button>
            </div>
          </div>

          <div key={activeTab} className="view-stage">
          {activeTab === "overview" && (
            <OverviewView
              state={state}
              metrics={metrics}
              onUpdateSettings={updateSettings}
              onOpenSkill={(key) => {
                setSelectedSkillKey(key);
                setActiveTab("skills");
                workspaceRef.current?.scrollIntoView({ behavior: "smooth" });
              }}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}
          {activeTab === "plan" && (
            <PlanView
              state={state}
              metrics={metrics}
              onUpdateWeek={updateWeek}
              onUpdateScorecard={updateScorecard}
              onOpenSkill={(key) => {
                setSelectedSkillKey(key);
                setActiveTab("skills");
              }}
            />
          )}
          {activeTab === "skills" && (
            <SkillsView
              state={state}
              selectedSkillKey={selectedSkillKey}
              onSelectSkill={setSelectedSkillKey}
              onUpdateItem={updateSkillItem}
              onUpdateLld={updateLld}
              onUpdateProject={updateProject}
              onUpdateStar={updateStar}
              onUpdateWeek={updateWeek}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}
          {activeTab === "practice" && (
            <PracticeView
              state={state}
              onUpdateLld={updateLld}
              onUpdateProject={updateProject}
            />
          )}
          {/* Hidden for now — uncomment to restore Research & Pipeline tabs
          {activeTab === "research" && (
            <ResearchView
              state={state}
              onUpdateResource={updateResource}
            />
          )}
          {activeTab === "pipeline" && (
            <PipelineView
              state={state}
              onUpdateCompany={updateCompany}
              onAddApplication={addApplication}
              onUpdateApplication={updateApplication}
              onDeleteApplication={deleteApplication}
              onAddMock={addMock}
              onUpdateMock={updateMock}
              onDeleteMock={deleteMock}
              onUpdateStar={updateStar}
              onUpdateOffer={updateOffer}
              onUpdateCriterionWeight={updateCriterionWeight}
            />
          )}
          */}
          </div>
        </div>

        <footer className="ws-footer">
          <div className="ws-footer-inner">
            <span>SWITCH GOAL · Exact Pendulum hero + 36 Excel sheets synced locally (backend-ready)</span>
            <a
              href="https://recall-sunil4224.vercel.app/"
              target="_blank"
              rel="noreferrer"
              style={{ color: "#f5f2ea", textDecoration: "underline" }}
            >
              recall-sunil4224.vercel.app ↗
            </a>
          </div>
        </footer>
      </div>

      {/* Original DemoTools only shows if ?demo=1 is present in URL */}
      <DemoTools site={site} setSite={setSite} />
      {toast && <div className="sg-toast" role="status" aria-live="polite">{toast}</div>}
    </div>
  );
}
