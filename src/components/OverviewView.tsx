"use client";

import { useState } from "react";
import { ArrowUpRight, AlertTriangle, CheckCircle2, SlidersHorizontal } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TrackerSettings, TrackerState } from "@/data/types";
import { formatShortDate, getSkillStats } from "@/lib/calculations";
import type { computeOverviewMetrics } from "@/lib/calculations";

type Metrics = ReturnType<typeof computeOverviewMetrics>;

interface Props {
  state: TrackerState;
  metrics: Metrics;
  onUpdateSettings: (patch: Partial<TrackerSettings>) => void;
  onOpenSkill: (skillKey: string) => void;
  onNavigate: (tab: "plan" | "research" | "practice" | "pipeline") => void;
}

export function OverviewView({ state, metrics, onUpdateSettings, onOpenSkill, onNavigate }: Props) {
  const [showAssumptions, setShowAssumptions] = useState(false);
  const { settings } = state;

  const skillRows = state.skills.map((sk) => ({ skill: sk, stats: getSkillStats(sk) }));

  const skillChartData = skillRows.map(({ skill, stats }) => ({
    name: skill.name.split(" (")[0].slice(0, 20),
    pct: Math.round(stats.corePct * 100),
    done: stats.coreDone,
    total: stats.coreTotal,
  }));

  const freqChartData = state.topicRanking.slice(0, 14).map((t) => ({
    topic: t.topic.slice(0, 20),
    all: Math.round(t.all * 100),
    productGcc: Math.round(t.productGcc * 100),
    services: Math.round(t.services * 100),
  }));

  const isShort = metrics.bufferHrs < 0;

  return (
    <div>
      {/* Header */}
      <div className="section-head">
        <div>
          <p className="section-eyebrow">01 / Master Overview</p>
          <h2 className="section-title">
            Plan settings &amp; <span className="serif-italic">capacity</span> check
          </h2>
          <p className="section-desc">
            Every formula mirrors your Excel workbook live. Adjust start date, weekly hours, or pacing assumptions below — all progress recalculates instantly.
          </p>
        </div>
        <button type="button" className="btn-outline" onClick={() => setShowAssumptions((v) => !v)}>
          <SlidersHorizontal size={14} />
          {showAssumptions ? "Hide assumptions" : "Edit assumptions"}
        </button>
      </div>

      {/* Capacity Alert Banner */}
      <div className={`capacity-alert ${isShort ? "short" : "ok"}`}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {isShort ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          <span>
            {isShort
              ? `SHORT by ${Math.abs(Math.round(metrics.bufferHrs))} hrs — Needs ~${Math.ceil(metrics.hrsPerWeekNeeded)} hrs/week, trim Core scope, or extend by ${Math.ceil(Math.abs(metrics.bufferHrs) / Math.max(1, settings.hoursPerWeek))} week(s).`
              : `ON CAPACITY — +${Math.round(metrics.bufferHrs)} hrs buffer across ${settings.weeks} weeks (${metrics.hrsPerWeekNeeded.toFixed(1)} hrs/week needed).`}
          </span>
        </div>
        <strong>
          {metrics.totalRequiredHrs.toFixed(1)} req / {metrics.totalAvailableHrs} avail hrs
        </strong>
      </div>

      {/* Settings + Hours Breakdown */}
      <div className="grid-2" style={{ marginBottom: 32 }}>
        <div className="panel">
          <div className="detail-label" style={{ marginBottom: 14 }}>Plan Controls</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 14 }}>
            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600 }}>
              Plan Start Date (Monday)
              <input
                type="date"
                className="input-ed mono"
                value={settings.startDate}
                onChange={(e) => e.target.value && onUpdateSettings({ startDate: e.target.value })}
              />
            </label>
            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600 }}>
              Weeks in Plan
              <input
                type="number"
                min={4}
                max={52}
                className="input-ed mono"
                value={settings.weeks}
                onChange={(e) => onUpdateSettings({ weeks: Math.max(4, Math.min(52, Number(e.target.value) || 16)) })}
              />
            </label>
            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600 }}>
              Hours Available / Week
              <input
                type="number"
                min={5}
                max={70}
                step={1}
                className="input-ed mono"
                value={settings.hoursPerWeek}
                onChange={(e) => onUpdateSettings({ hoursPerWeek: Math.max(5, Number(e.target.value) || 20) })}
              />
            </label>
            <div style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600 }}>
              Target Offer Date
              <div className="input-ed mono" style={{ background: "var(--paper)" }}>
                {formatShortDate(metrics.targetOfferDate)}
              </div>
            </div>
          </div>

          {showAssumptions && (
            <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid var(--paper-border)", display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
              {([
                ["hoursPerDsa", "Hrs / DSA problem"],
                ["hoursPerJavaProgram", "Hrs / Java program"],
                ["hoursPerSqlQuery", "Hrs / SQL query"],
                ["hoursPerMachineCoding", "Hrs / LLD attempt"],
                ["mocksPlanned", "Mocks planned"],
                ["hoursPerMock", "Hrs / mock"],
                ["jobSearchAdminHours", "Job-search admin hrs"],
              ] as const).map(([key, label]) => (
                <label key={key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 12 }}>
                  <span>{label}</span>
                  <input
                    type="number"
                    step={0.05}
                    min={0}
                    className="input-ed input-num"
                    value={settings[key]}
                    onChange={(e) => onUpdateSettings({ [key]: Math.max(0, Number(e.target.value) || 0) })}
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="panel">
          <div className="detail-label" style={{ marginBottom: 12 }}>Required Hours Breakdown (Core Scope)</div>
          <div style={{ display: "grid", gap: 9 }}>
            {[
              ["Concept modules (19 sheets)", metrics.hoursBreakdown.conceptCoreHrs],
              ["Flagship project (45 tasks)", metrics.hoursBreakdown.projHrs],
              [`DSA problems (${metrics.counts.dsaCoreCount} Core)`, metrics.hoursBreakdown.dsaHrs],
              ["Job-search admin", metrics.hoursBreakdown.adminHrs],
              [`Machine coding / LLD (${metrics.counts.lldCoreTotal} Core)`, metrics.hoursBreakdown.lldHrs],
              [`Java programs (${metrics.counts.javaCoreCount} Core)`, metrics.hoursBreakdown.javaHrs],
              [`Mock interviews (${settings.mocksPlanned})`, metrics.hoursBreakdown.mockHrs],
              [`SQL queries (${metrics.counts.sqlCoreCount} Core)`, metrics.hoursBreakdown.sqlHrs],
            ].map(([label, hrs]) => {
              const pct = metrics.totalRequiredHrs > 0 ? ((hrs as number) / metrics.totalRequiredHrs) * 100 : 0;
              return (
                <div key={label as string} style={{ display: "grid", gridTemplateColumns: "1fr 70px 62px", gap: 10, alignItems: "center", fontSize: 12.5 }}>
                  <span>{label as string}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>
                  <span className="mono" style={{ textAlign: "right", fontWeight: 700 }}>{(hrs as number).toFixed(1)}h</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4-Phase Roadmap */}
      <div className="section-head" style={{ marginTop: 12 }}>
        <div>
          <p className="section-eyebrow">02 / 4-Phase Execution</p>
          <h2 className="section-title">From foundation to <span className="serif-italic">signed offer</span></h2>
        </div>
        <button type="button" className="btn-outline" onClick={() => onNavigate("plan")}>
          Open 16-Week Plan <ArrowUpRight size={14} />
        </button>
      </div>

      <div className="grid-4" style={{ marginBottom: 40 }}>
        {metrics.phaseStats.map((ph, i) => (
          <div key={ph.name} className="panel" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <span className="badge badge-core">W{ph.weeks}</span>
                <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>{ph.weeksDone}/{ph.weeksTotal} wks</span>
              </div>
              <h3 style={{ margin: "0 0 8px", fontSize: 17, fontWeight: 900, letterSpacing: "-.02em" }}>
                {i + 1}. {ph.name.replace(/^\d+\.\s*/, "")}
              </h3>
              <p style={{ margin: "0 0 10px", fontSize: 12.5, lineHeight: 1.5, color: "#cfd5e2" }}>{ph.focus}</p>
              <p style={{ margin: 0, fontSize: 11.5, lineHeight: 1.45, color: "var(--ink-muted)" }}>
                <strong>Exit:</strong> {ph.exitCriteria}
              </p>
            </div>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 5 }} className="mono">
                <span>{ph.done}/{ph.due} core items</span>
                <strong>{Math.round(ph.progress * 100)}%</strong>
              </div>
              <div className="bar-track">
                <div className="bar-fill crimson" style={{ width: `${Math.round(ph.progress * 100)}%` }} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid-2" style={{ marginBottom: 40 }}>
        <div className="panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
            <div>
              <div className="detail-label">Live Telemetry</div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 900 }}>Core progress by skill (%)</h3>
            </div>
            <span className="mono" style={{ fontSize: 11, color: "var(--ink-muted)" }}>22 sheets</span>
          </div>
          <div style={{ width: "100%", height: 390 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={skillChartData} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
                <CartesianGrid stroke="#252936" strokeDasharray="2 2" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "#9aa2b2" }} unit="%" />
                <YAxis type="category" dataKey="name" width={132} tick={{ fontSize: 11, fill: "#e4e8f0" }} />
                <Tooltip
                  formatter={(v) => [`${v}%`, "Core Done"]}
                  contentStyle={{ background: "#08090c", border: "1px solid #2b3040", color: "#f2f4f8", fontSize: 12, fontFamily: "var(--font-code)" }}
                />
                <Bar dataKey="pct" fill="#d4af37" radius={0} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
            <div>
              <div className="detail-label">Interview Signal (n = 20)</div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 900 }}>Topics asked in 2025–26 reports</h3>
            </div>
            {/* Hidden while Research tab is commented out
            <button type="button" className="mono" style={{ border: 0, background: "none", fontSize: 11, textDecoration: "underline", cursor: "pointer" }} onClick={() => onNavigate("research")}>
              Matrix ↗
            </button>
            */}
          </div>
          <div style={{ width: "100%", height: 390 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={freqChartData} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
                <CartesianGrid stroke="#252936" strokeDasharray="2 2" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "#9aa2b2" }} unit="%" />
                <YAxis type="category" dataKey="topic" width={132} tick={{ fontSize: 11, fill: "#e4e8f0" }} />
                <Tooltip
                  formatter={(v) => [`${v}%`, "Share of reports"]}
                  contentStyle={{ background: "#08090c", border: "1px solid #2b3040", color: "#f2f4f8", fontSize: 12, fontFamily: "var(--font-code)" }}
                />
                <Bar dataKey="all" fill="#e23636" radius={0} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Skills Leaderboard (Image 1 table style + Excel Overview R30:R52) */}
      <div className="section-head">
        <div>
          <p className="section-eyebrow">03 / Skills Leaderboard</p>
          <h2 className="section-title">All 22 curriculum <span className="serif-italic">tracks</span></h2>
          <p className="section-desc">Click any track to open its full module list, interview Q&amp;A, practice problems, status dropdown, confidence score, and notes.</p>
        </div>
      </div>

      <div className="table-wrap" style={{ marginBottom: 40 }}>
        <table className="ed-table">
          <thead>
            <tr>
              <th style={{ width: 42 }}>#</th>
              <th>Skill / Tech Area</th>
              <th>Priority</th>
              <th>Weeks</th>
              <th style={{ textAlign: "right" }}>Items</th>
              <th style={{ textAlign: "right" }}>Core</th>
              <th style={{ textAlign: "right" }}>Done</th>
              <th style={{ width: 140 }}>Progress</th>
              <th style={{ textAlign: "right" }}>Open</th>
            </tr>
          </thead>
          <tbody>
            {skillRows.map(({ skill, stats }) => {
              const pCls = skill.priority === "Must" ? "badge-must" : skill.priority === "Should" ? "badge-should" : "badge-plus";
              return (
                <tr key={skill.key} style={{ cursor: "pointer" }} onClick={() => onOpenSkill(skill.key)}>
                  <td className="mono" style={{ color: "var(--ink-muted)" }}>{String(skill.index).padStart(2, "0")}</td>
                  <td>
                    <div style={{ fontWeight: 800, fontSize: 13.5 }}>{skill.name}</div>
                    <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)", marginTop: 2 }}>
                      {skill.kind === "practice" ? "Hands-on practice set" : `${skill.conceptPoints} concepts · ${skill.qaCount} Q&A · ${skill.programCount} tasks`}
                      {stats.revisit > 0 ? ` · ${stats.revisit} to revisit` : ""}
                    </div>
                  </td>
                  <td><span className={`badge ${pCls}`}>{skill.priority}</span></td>
                  <td className="mono" style={{ whiteSpace: "nowrap" }}>{skill.weeks}</td>
                  <td className="mono" style={{ textAlign: "right" }}>{stats.total}</td>
                  <td className="mono" style={{ textAlign: "right", fontWeight: 700 }}>{stats.coreTotal}</td>
                  <td className="mono" style={{ textAlign: "right" }}>{stats.coreDone}</td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div className="bar-track" style={{ flex: 1 }}>
                        <div className={`bar-fill ${stats.corePct === 1 ? "forest" : ""}`} style={{ width: `${Math.round(stats.corePct * 100)}%` }} />
                      </div>
                      <span className="mono" style={{ fontSize: 11, minWidth: 34, textAlign: "right" }}>{Math.round(stats.corePct * 100)}%</span>
                    </div>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: "var(--crimson)" }}>Open ↗</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Market Snapshot */}
      <div className="section-head">
        <div>
          <p className="section-eyebrow">04 / Market Snapshot</p>
          <h2 className="section-title">Key 2026–27 <span className="serif-italic">signals</span></h2>
        </div>
        {/* Hidden while Research tab is commented out
        <button type="button" className="btn-outline" onClick={() => onNavigate("research")}>
          All 24 findings &amp; links <ArrowUpRight size={14} />
        </button>
        */}
      </div>
      <div className="grid-3">
        {state.marketData.slice(0, 6).map((m) => (
          <div key={String(m.num)} className="panel" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10 }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
                <span className="badge badge-stretch">{m.category}</span>
                <span className="mono" style={{ fontSize: 10, color: "var(--ink-muted)" }}>{m.date}</span>
              </div>
              <p style={{ margin: "0 0 8px", fontWeight: 700, fontSize: 13.5, lineHeight: 1.45 }}>{m.finding}</p>
              <p style={{ margin: 0, fontSize: 12, color: "var(--ink-muted)", lineHeight: 1.45 }}>{m.meaning}</p>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, paddingTop: 8, borderTop: "1px solid var(--paper-border)" }}>
              <span style={{ color: "var(--ink-muted)" }}>{m.source.slice(0, 32)}</span>
              {m.url ? (
                <a href={m.url} target="_blank" rel="noreferrer" className="mono" style={{ color: "var(--crimson)", fontWeight: 700 }}>
                  Source ↗
                </a>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
