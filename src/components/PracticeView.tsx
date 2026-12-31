"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { ItemStatus, LldProblem, ProjectTask, TrackerState } from "@/data/types";

interface Props {
  state: TrackerState;
  onUpdateLld: (id: string, patch: Partial<LldProblem>) => void;
  onUpdateProject: (id: string, patch: Partial<ProjectTask>) => void;
}

export function PracticeView({ state, onUpdateLld, onUpdateProject }: Props) {
  const [sub, setSub] = useState<"lld" | "project">("lld");
  const [tierFilter, setTierFilter] = useState("All");
  const [catFilter, setCatFilter] = useState("All");
  const [expanded, setExpanded] = useState<string | null>(null);

  const lldCore = state.lldProblems.filter((p) => p.tier === "Core");
  const lldDone = lldCore.filter((p) => p.status === "Completed").length;
  const projDone = state.projectTasks.filter((t) => t.status === "Completed").length;
  const projHrsDone = state.projectTasks.filter((t) => t.status === "Completed").reduce((s, t) => s + (t.estHrs || 0), 0);
  const projHrsTotal = state.projectTasks.reduce((s, t) => s + (t.estHrs || 0), 0);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(state.projectTasks.map((t) => t.category)))],
    [state.projectTasks]
  );

  const statusCls = (s: ItemStatus) => (s === "Completed" ? "completed" : s === "In Progress" ? "in-progress" : "");

  return (
    <div>
      <div className="section-head">
        <div>
          <p className="section-eyebrow">Sheets D &amp; E / Hands-on Build</p>
          <h2 className="section-title">
            Machine coding &amp; <span className="serif-italic">flagship</span> build
          </h2>
          <p className="section-desc">
            90-minute LLD coding drills (with attempt scoring) and the 45-task production backend service roadmap.
          </p>
        </div>
      </div>

      <div className="sub-tabs">
        <button type="button" className="sub-tab" data-active={sub === "lld"} onClick={() => setSub("lld")}>
          Machine Coding / LLD ({lldDone}/{lldCore.length} core)
        </button>
        <button type="button" className="sub-tab" data-active={sub === "project"} onClick={() => setSub("project")}>
          Flagship Project ({projDone}/{state.projectTasks.length} · {projHrsDone.toFixed(1)}/{projHrsTotal.toFixed(1)}h)
        </button>
      </div>

      <div key={sub} className="view-stage">
      {sub === "lld" ? (
        <>
          <div className="filter-bar">
            {["All", "Core", "Stretch"].map((t) => (
              <button
                key={t}
                type="button"
                className={tierFilter === t ? "btn-ink" : "btn-outline"}
                style={{ padding: "6px 12px", fontSize: 11 }}
                onClick={() => setTierFilter(t)}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="table-wrap">
            <div style={{ minWidth: 880 }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "32px 38px minmax(180px, 1.3fr) minmax(130px, 1fr) 82px 46px 126px 64px 64px 54px",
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
                <div style={{ padding: "11px 6px" }}>Problem</div>
                <div style={{ padding: "11px 6px" }}>Reported Where</div>
                <div style={{ padding: "11px 6px" }}>Tier</div>
                <div style={{ padding: "11px 6px" }}>Wk</div>
                <div style={{ padding: "11px 6px" }}>Status</div>
                <div style={{ padding: "11px 4px", textAlign: "center" }}>Att 1</div>
                <div style={{ padding: "11px 4px", textAlign: "center" }}>Att 2</div>
                <div style={{ padding: "11px 6px", textAlign: "center" }}>Best</div>
              </div>
              {state.lldProblems
                .filter((p) => tierFilter === "All" || p.tier === tierFilter)
                .map((p) => {
                  const isOpen = expanded === p.id;
                  const best =
                    p.attempt1 !== null || p.attempt2 !== null
                      ? Math.max(p.attempt1 ?? 0, p.attempt2 ?? 0)
                      : null;
                  return (
                    <div key={p.id}>
                      <div style={{ display: "grid", gridTemplateColumns: "32px 38px minmax(180px, 1.3fr) minmax(130px, 1fr) 82px 46px 126px 64px 64px 54px", alignItems: "center", borderBottom: "1px solid var(--paper-border)", background: isOpen ? "#faf7f0" : undefined }}>
                        <button
                          type="button"
                          onClick={() => setExpanded(isOpen ? null : p.id)}
                          style={{ border: 0, background: "none", cursor: "pointer", padding: "11px 0", display: "grid", placeItems: "center" }}
                        >
                          {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </button>
                        <div className="mono" style={{ padding: "10px 6px", fontSize: 11, color: "var(--ink-muted)" }}>{p.num}</div>
                        <button
                          type="button"
                          onClick={() => setExpanded(isOpen ? null : p.id)}
                          style={{ border: 0, background: "none", cursor: "pointer", textAlign: "left", padding: "10px 6px", fontWeight: 700, fontSize: 13 }}
                        >
                          {p.problem}
                        </button>
                        <div style={{ padding: "10px 6px", fontSize: 12, color: "var(--ink-muted)" }}>{p.reportedWhere}</div>
                        <div style={{ padding: "10px 6px" }}>
                          <span className={`badge ${p.tier === "Core" ? "badge-core" : "badge-stretch"}`}>{p.tier}</span>
                        </div>
                        <div className="mono" style={{ padding: "10px 6px", fontSize: 11.5 }}>{p.targetWeek ? `W${p.targetWeek}` : "—"}</div>
                        <div style={{ padding: "8px 6px" }}>
                          <select
                            className={`status-select ${statusCls(p.status)}`}
                            style={{ width: "100%" }}
                            value={p.status}
                            onChange={(e) => onUpdateLld(p.id, { status: e.target.value as ItemStatus })}
                          >
                            <option value="Not Started">Not Started</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Completed">Completed</option>
                          </select>
                        </div>
                        <div style={{ padding: "8px 4px" }}>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            placeholder="—"
                            className="input-ed input-num"
                            style={{ width: "100%", padding: "4px 6px", fontSize: 12 }}
                            value={p.attempt1 ?? ""}
                            onChange={(e) => onUpdateLld(p.id, { attempt1: e.target.value === "" ? null : Number(e.target.value) })}
                          />
                        </div>
                        <div style={{ padding: "8px 4px" }}>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            placeholder="—"
                            className="input-ed input-num"
                            style={{ width: "100%", padding: "4px 6px", fontSize: 12 }}
                            value={p.attempt2 ?? ""}
                            onChange={(e) => onUpdateLld(p.id, { attempt2: e.target.value === "" ? null : Number(e.target.value) })}
                          />
                        </div>
                        <div className="mono" style={{ padding: "10px 6px", textAlign: "center", fontWeight: 700, color: best && best >= 8 ? "var(--forest)" : "var(--ink)" }}>
                          {best ?? "—"}
                        </div>
                      </div>

                      {isOpen && (
                        <div className="expand-row-detail">
                          <div className="detail-cols">
                            <div>
                              <div className="detail-label">Concepts / Patterns</div>
                              <p className="detail-pre">{p.concepts}</p>
                            </div>
                            <div>
                              <div className="detail-label">Key Entities</div>
                              <p className="detail-pre">{p.entities}</p>
                            </div>
                            <div>
                              <div className="detail-label">Follow-ups to Practise</div>
                              <p className="detail-pre">{p.followUps}</p>
                            </div>
                          </div>
                          <div>
                            <div className="detail-label">Notes &amp; Repo Link</div>
                            <textarea
                              rows={2}
                              className="textarea-ed"
                              value={p.notes}
                              placeholder="What went well, edge cases missed, link to code..."
                              onChange={(e) => onUpdateLld(p.id, { notes: e.target.value })}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="filter-bar">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                className={catFilter === c ? "btn-ink" : "btn-outline"}
                style={{ padding: "6px 11px", fontSize: 11 }}
                onClick={() => setCatFilter(c)}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="table-wrap">
            <table className="ed-table">
              <thead>
                <tr>
                  <th style={{ width: 42 }}>#</th>
                  <th>Task</th>
                  <th>Category</th>
                  <th>Wk</th>
                  <th style={{ textAlign: "right" }}>Est. Hrs</th>
                  <th>Status</th>
                  <th>Evidence (URL / PR)</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {state.projectTasks
                  .filter((t) => catFilter === "All" || t.category === catFilter)
                  .map((t) => (
                    <tr key={t.id}>
                      <td className="mono" style={{ color: "var(--ink-muted)" }}>{t.num}</td>
                      <td style={{ fontWeight: 700, minWidth: 220 }}>{t.task}</td>
                      <td><span className="badge badge-stretch">{t.category}</span></td>
                      <td className="mono">W{t.week}</td>
                      <td className="mono" style={{ textAlign: "right" }}>{t.estHrs}</td>
                      <td>
                        <select
                          className={`status-select ${statusCls(t.status)}`}
                          value={t.status}
                          onChange={(e) => onUpdateProject(t.id, { status: e.target.value as ItemStatus })}
                        >
                          <option value="Not Started">Not Started</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>
                      <td>
                        <input
                          type="text"
                          className="input-ed mono"
                          style={{ width: "100%", minWidth: 160, padding: "5px 8px", fontSize: 11.5 }}
                          placeholder="https://github.com/..."
                          value={t.evidence}
                          onChange={(e) => onUpdateProject(t.id, { evidence: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="input-ed"
                          style={{ width: "100%", minWidth: 150, padding: "5px 8px", fontSize: 12 }}
                          placeholder="Notes..."
                          value={t.notes}
                          onChange={(e) => onUpdateProject(t.id, { notes: e.target.value })}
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
