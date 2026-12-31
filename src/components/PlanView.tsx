"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ItemStatus, TrackerState, WeeklyScorecardRow } from "@/data/types";
import { formatShortDate } from "@/lib/calculations";
import type { computeOverviewMetrics } from "@/lib/calculations";

type Metrics = ReturnType<typeof computeOverviewMetrics>;

interface Props {
  state: TrackerState;
  metrics: Metrics;
  onUpdateWeek: (week: number, patch: { status?: ItemStatus; rating?: number | null }) => void;
  onUpdateScorecard: (week: number, patch: Partial<WeeklyScorecardRow>) => void;
  onOpenSkill: (skillKey: string) => void;
}

export function PlanView({ state, metrics, onUpdateWeek, onUpdateScorecard, onOpenSkill }: Props) {
  const [sub, setSub] = useState<"roadmap" | "scorecard">("roadmap");
  const [phaseFilter, setPhaseFilter] = useState<string>("All");

  const phases = ["All", ...Array.from(new Set(metrics.weekStats.map((w) => w.phase)))];
  const visibleWeeks = metrics.weekStats.filter((w) => phaseFilter === "All" || w.phase === phaseFilter);

  const chartData = metrics.scorecardComputed.map((r) => ({
    label: `W${r.week}`,
    plannedHrs: r.plannedHrs,
    actualHrs: Number(r.actualHrs) || 0,
    dsaTarget: r.dsaCumTarget,
    dsaSolved: r.dsaCumSolved,
  }));

  const statusCls = (s: ItemStatus) => (s === "Completed" ? "completed" : s === "In Progress" ? "in-progress" : "");

  return (
    <div>
      <div className="section-head">
        <div>
          <p className="section-eyebrow">16_Week_Plan &amp; Weekly_Scorecard</p>
          <h2 className="section-title">
            Week-by-week <span className="serif-italic">execution</span>
          </h2>
          <p className="section-desc">
            Track weekly deliverables, log actual study hours, and monitor cumulative DSA pace against your 16-week target.
          </p>
        </div>
      </div>

      <div className="sub-tabs">
        <button type="button" className="sub-tab" data-active={sub === "roadmap"} onClick={() => setSub("roadmap")}>
          16-Week Roadmap ({metrics.weekStats.length})
        </button>
        <button type="button" className="sub-tab" data-active={sub === "scorecard"} onClick={() => setSub("scorecard")}>
          Weekly Scorecard &amp; Charts
        </button>
      </div>

      <div key={sub} className="view-stage">
      {sub === "roadmap" ? (
        <>
          <div className="filter-bar">
            {phases.map((p) => (
              <button
                key={p}
                type="button"
                className={phaseFilter === p ? "btn-ink" : "btn-outline"}
                style={{ padding: "6px 12px", fontSize: 11 }}
                onClick={() => setPhaseFilter(p)}
              >
                {p}
              </button>
            ))}
          </div>

          <div style={{ display: "grid", gap: 14 }}>
            {visibleWeeks.map((wk) => {
              const isCurrent = metrics.currentWeek === wk.week;
              return (
                <article
                  key={wk.week}
                  className="panel"
                  style={{
                    borderLeft: isCurrent ? "4px solid var(--crimson)" : "4px solid var(--ink)",
                    padding: "18px 20px",
                  }}
                >
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
                    <div>
                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <span className="badge badge-core">WEEK {String(wk.week).padStart(2, "0")}</span>
                        <span className="badge badge-stretch">{wk.phase}</span>
                        {isCurrent && <span className="badge badge-must">CURRENT WEEK</span>}
                        <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                          {formatShortDate(wk.start)} → {formatShortDate(wk.end)}
                        </span>
                      </div>
                      <h3 style={{ margin: "4px 0 0", fontSize: 18, fontWeight: 900, letterSpacing: "-.02em" }}>{wk.theme}</h3>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                      <div style={{ minWidth: 110 }}>
                        <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)", marginBottom: 3, textAlign: "right" }}>
                          {wk.done}/{wk.due} items ({Math.round(wk.pct * 100)}%)
                        </div>
                        <div className="bar-track">
                          <div className={`bar-fill ${wk.pct === 1 ? "forest" : "crimson"}`} style={{ width: `${Math.round(wk.pct * 100)}%` }} />
                        </div>
                      </div>

                      <select
                        className={`status-select ${statusCls(wk.status)}`}
                        value={wk.status}
                        onChange={(e) => onUpdateWeek(wk.week, { status: e.target.value as ItemStatus })}
                        aria-label={`Week ${wk.week} status`}
                      >
                        <option value="Not Started">Not Started</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>

                      <select
                        className="status-select"
                        value={wk.rating ?? ""}
                        onChange={(e) => onUpdateWeek(wk.week, { rating: e.target.value ? Number(e.target.value) : null })}
                        aria-label={`Week ${wk.week} rating`}
                      >
                        <option value="">Rating —</option>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>★ {n}/5</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid-4" style={{ gap: 14, fontSize: 12.5, lineHeight: 1.5 }}>
                    <div>
                      <div className="detail-label">Learn (Concepts)</div>
                      <p style={{ margin: 0 }}>{wk.learn}</p>
                    </div>
                    <div>
                      <div className="detail-label">Build (Flagship Project)</div>
                      <p style={{ margin: 0 }}>{wk.build}</p>
                    </div>
                    <div>
                      <div className="detail-label">Practice Targets</div>
                      <p style={{ margin: 0 }}>{wk.practice}</p>
                    </div>
                    <div>
                      <div className="detail-label">Job-Search &amp; Checkpoint</div>
                      <p style={{ margin: "0 0 8px" }}>{wk.interviewActions}</p>
                      <div style={{ background: "var(--paper)", padding: "6px 9px", borderLeft: "2px solid var(--ochre)", fontSize: 11.5 }}>
                        <strong>Exit:</strong> {wk.checkpoint}
                      </div>
                    </div>
                  </div>

                  {wk.sheets.length > 0 && (
                    <div style={{ marginTop: 14, paddingTop: 10, borderTop: "1px solid var(--paper-border)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                      <span className="mono" style={{ fontSize: 10, color: "var(--ink-muted)", marginRight: 4, textTransform: "uppercase" }}>Sheets:</span>
                      {wk.sheets.map((sh) => {
                        const isSkill = state.skills.some((s) => s.key === sh);
                        return isSkill ? (
                          <button
                            key={sh}
                            type="button"
                            className="badge badge-stretch"
                            style={{ cursor: "pointer" }}
                            onClick={() => onOpenSkill(sh)}
                          >
                            {sh} ↗
                          </button>
                        ) : (
                          <span key={sh} className="badge badge-awareness">{sh}</span>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div className="grid-2" style={{ marginBottom: 24 }}>
            <div className="panel">
              <div className="detail-label">Hours Pace</div>
              <h3 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 900 }}>Hours per week: planned vs actual</h3>
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid stroke="#252936" strokeDasharray="2 2" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#9aa2b2" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#9aa2b2" }} />
                    <Tooltip contentStyle={{ background: "#08090c", border: "1px solid #2b3040", color: "#f2f4f8", fontSize: 12, fontFamily: "var(--font-code)" }} />
                    <Legend wrapperStyle={{ fontSize: 11, color: "#cfd5e2" }} />
                    <Bar dataKey="plannedHrs" name="Planned hrs" fill="#3a4154" />
                    <Bar dataKey="actualHrs" name="Actual hrs" fill="#e23636" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="panel">
              <div className="detail-label">DSA Trajectory</div>
              <h3 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 900 }}>Cumulative DSA: target vs solved</h3>
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid stroke="#252936" strokeDasharray="2 2" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#9aa2b2" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#9aa2b2" }} />
                    <Tooltip contentStyle={{ background: "#08090c", border: "1px solid #2b3040", color: "#f2f4f8", fontSize: 12, fontFamily: "var(--font-code)" }} />
                    <Legend wrapperStyle={{ fontSize: 11, color: "#cfd5e2" }} />
                    <Line type="monotone" dataKey="dsaTarget" name="Cumulative target" stroke="#d4af37" strokeWidth={2} dot={{ r: 2.5 }} />
                    <Line type="monotone" dataKey="dsaSolved" name="Cumulative solved" stroke="#e23636" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="table-wrap">
            <table className="ed-table">
              <thead>
                <tr>
                  <th>Wk</th>
                  <th>Dates &amp; Theme</th>
                  <th style={{ textAlign: "right" }}>Planned</th>
                  <th style={{ textAlign: "right" }}>Actual hrs</th>
                  <th style={{ textAlign: "right" }}>Hrs %</th>
                  <th style={{ textAlign: "right" }}>DSA Plan</th>
                  <th style={{ textAlign: "right" }}>DSA Solved</th>
                  <th style={{ textAlign: "right" }}>Cum T/S</th>
                  <th style={{ textAlign: "right" }}>Apps</th>
                  <th style={{ textAlign: "right" }}>Ref.</th>
                  <th style={{ textAlign: "right" }}>Mocks</th>
                  <th>Weekly Reflection</th>
                </tr>
              </thead>
              <tbody>
                {metrics.scorecardComputed.map((row) => (
                  <tr key={row.week}>
                    <td className="mono" style={{ fontWeight: 700 }}>W{row.week}</td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{row.theme}</div>
                      <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)" }}>{formatShortDate(row.start)}</div>
                    </td>
                    <td className="mono" style={{ textAlign: "right" }}>{row.plannedHrs}</td>
                    <td style={{ textAlign: "right" }}>
                      <input
                        type="number"
                        step={0.5}
                        min={0}
                        className="input-ed input-num"
                        style={{ width: 64, padding: "4px 6px" }}
                        value={row.actualHrs ?? ""}
                        placeholder="0"
                        onChange={(e) => onUpdateScorecard(row.week, { actualHrs: e.target.value === "" ? null : Number(e.target.value) })}
                      />
                    </td>
                    <td className="mono" style={{ textAlign: "right", fontWeight: 700, color: row.hoursPct >= 1 ? "var(--forest)" : row.hoursPct > 0 ? "var(--ochre)" : "var(--ink-muted)" }}>
                      {Math.round(row.hoursPct * 100)}%
                    </td>
                    <td className="mono" style={{ textAlign: "right" }}>{row.dsaPlanned}</td>
                    <td className="mono" style={{ textAlign: "right", fontWeight: 700 }}>{row.dsaSolved}</td>
                    <td className="mono" style={{ textAlign: "right", color: "var(--ink-muted)" }}>{row.dsaCumTarget}/{row.dsaCumSolved}</td>
                    <td style={{ textAlign: "right" }}>
                      <input
                        type="number"
                        min={0}
                        className="input-ed input-num"
                        style={{ width: 52, padding: "4px 6px" }}
                        value={row.appsSent ?? ""}
                        placeholder="0"
                        onChange={(e) => onUpdateScorecard(row.week, { appsSent: e.target.value === "" ? null : Number(e.target.value) })}
                      />
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <input
                        type="number"
                        min={0}
                        className="input-ed input-num"
                        style={{ width: 52, padding: "4px 6px" }}
                        value={row.referrals ?? ""}
                        placeholder="0"
                        onChange={(e) => onUpdateScorecard(row.week, { referrals: e.target.value === "" ? null : Number(e.target.value) })}
                      />
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <input
                        type="number"
                        min={0}
                        className="input-ed input-num"
                        style={{ width: 52, padding: "4px 6px" }}
                        value={row.mocksDone ?? ""}
                        placeholder="0"
                        onChange={(e) => onUpdateScorecard(row.week, { mocksDone: e.target.value === "" ? null : Number(e.target.value) })}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="input-ed"
                        style={{ width: "100%", minWidth: 160, padding: "4px 7px", fontSize: 12 }}
                        value={row.reflection}
                        placeholder="Key win / blocker..."
                        onChange={(e) => onUpdateScorecard(row.week, { reflection: e.target.value })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      </div>
    </div>
  );
}
