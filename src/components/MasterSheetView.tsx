"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Download, Search } from "lucide-react";
import type { TrackerState } from "@/data/types";
import { formatShortDate, addDaysIso } from "@/lib/calculations";
import { formatHrs } from "@/lib/dailyPlanner";

interface Props {
  state: TrackerState;
  onJumpToWeek: (week: number) => void;
  onOpenSkill: (skillKey: string) => void;
}

interface WeekRow {
  week: number;
  start: string;
  end: string;
  phase: string;
  theme: string;
  concepts: { sheetKey: string; sheet: string; title: string; tier: string; status: string; hrs: number }[];
  practice: { label: string; title: string; tier: string; status: string; sheetKey?: string }[];
  dsa: { category: string; title: string; difficulty: string; status: string }[];
  career: string[];
  checkpoint: string;
  sheets: string[];
  totalItems: number;
  doneItems: number;
  totalHrs: number;
}

export function MasterSheetView({ state, onJumpToWeek, onOpenSkill }: Props) {
  const [query, setQuery] = useState("");
  const [phaseFilter, setPhaseFilter] = useState("All");
  const [includeExtra, setIncludeExtra] = useState(false);

  const rows: WeekRow[] = useMemo(() => {
    const maxW = Math.max(16, state.settings.weeks);
    return Array.from({ length: maxW }, (_, i) => {
      const week = i + 1;
      const meta = state.weeks.find((w) => w.week === week);
      const start = addDaysIso(state.settings.startDate, i * 7);
      const end = addDaysIso(state.settings.startDate, i * 7 + 6);

      const concepts: WeekRow["concepts"] = [];
      const practice: WeekRow["practice"] = [];
      const dsa: WeekRow["dsa"] = [];
      const career: string[] = [];
      let totalHrs = 0;

      for (const sk of state.skills) {
        for (const it of sk.items) {
          if (it.targetWeek !== week) continue;
          const ok = it.tier === "Core" || week === 16 || includeExtra;
          if (!ok) continue;

          if (sk.key === "4_DSA_Problems") {
            dsa.push({
              category: it.category || "DSA",
              title: it.title,
              difficulty: it.difficulty || "Medium",
              status: it.status,
            });
            totalHrs += state.settings.hoursPerDsa || 0.5;
          } else if (sk.kind === "practice") {
            const hrs =
              sk.key === "2_Java_Programs"
                ? state.settings.hoursPerJavaProgram || 0.25
                : state.settings.hoursPerSqlQuery || 0.2;
            practice.push({
              label: sk.key === "2_Java_Programs" ? "Java" : "SQL",
              title: it.title,
              tier: it.tier,
              status: it.status,
              sheetKey: sk.key,
            });
            totalHrs += hrs;
          } else {
            const hrs = Number(it.estHrs) || 1;
            concepts.push({
              sheetKey: sk.key,
              sheet: sk.name.split(" (")[0],
              title: it.title,
              tier: it.tier,
              status: it.status,
              hrs,
            });
            totalHrs += hrs;
          }
        }
      }

      for (const p of state.lldProblems) {
        if (p.targetWeek !== week) continue;
        if (p.tier !== "Core" && !includeExtra) continue;
        practice.push({ label: "LLD", title: p.problem, tier: p.tier, status: p.status });
        totalHrs += state.settings.hoursPerMachineCoding || 2;
      }

      for (const t of state.projectTasks) {
        if (t.week !== week) continue;
        practice.push({ label: "Project", title: t.task, tier: "Core", status: t.status });
        totalHrs += Number(t.estHrs) || 1;
      }

      if (week === 15) {
        for (const st of state.starStories) {
          if (!st.isExample) career.push(`STAR: ${st.prompt}`);
        }
      }
      if (meta?.interviewActions) career.push(meta.interviewActions);
      if (week === 16) {
        career.push("Offer evaluation (J_Offer_Compare)");
        career.push("Negotiation levers & written scripts");
        career.push("BGV readiness & handover plan");
      }

      const doneItems =
        concepts.filter((c) => c.status === "Completed").length +
        practice.filter((p) => p.status === "Completed").length +
        dsa.filter((d) => d.status === "Completed").length;
      const totalItems = concepts.length + practice.length + dsa.length;

      return {
        week,
        start,
        end,
        phase: meta?.phase ?? `Week ${week}`,
        theme: meta?.theme ?? "",
        concepts,
        practice,
        dsa,
        career,
        checkpoint: meta?.checkpoint ?? "",
        sheets: meta?.sheets ?? [],
        totalItems,
        doneItems,
        totalHrs,
      };
    });
  }, [state, includeExtra]);

  const phases = ["All", ...Array.from(new Set(rows.map((r) => r.phase)))];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (phaseFilter !== "All" && r.phase !== phaseFilter) return false;
      if (!q) return true;
      const hay = [
        `w${r.week}`,
        `week ${r.week}`,
        r.phase,
        r.theme,
        r.checkpoint,
        ...r.concepts.map((c) => `${c.sheet} ${c.title}`),
        ...r.practice.map((p) => `${p.label} ${p.title}`),
        ...r.dsa.map((d) => `${d.category} ${d.title}`),
        ...r.career,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rows, phaseFilter, query]);

  const grandTotals = useMemo(() => {
    const concepts = rows.reduce((s, r) => s + r.concepts.length, 0);
    const practice = rows.reduce((s, r) => s + r.practice.length, 0);
    const dsa = rows.reduce((s, r) => s + r.dsa.length, 0);
    const hrs = rows.reduce((s, r) => s + r.totalHrs, 0);
    const done = rows.reduce((s, r) => s + r.doneItems, 0);
    const items = rows.reduce((s, r) => s + r.totalItems, 0);
    return { weeks: rows.length, concepts, practice, dsa, hrs, done, items };
  }, [rows]);

  const exportCsv = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const header = [
      "Week",
      "Start",
      "End",
      "Phase",
      "Theme",
      "Total Items",
      "Done",
      "Est. Hrs",
      "Theory / Concept Topics",
      "Practice (Java / SQL / LLD / Project)",
      "DSA Topics",
      "Career & Interview Actions",
      "Checkpoint",
    ];
    const lines = [
      header.map(esc).join(","),
      ...rows.map((r) =>
        [
          `Week ${r.week}`,
          r.start,
          r.end,
          r.phase,
          r.theme,
          r.totalItems,
          r.doneItems,
          r.totalHrs.toFixed(1),
          r.concepts.map((c) => `[${c.sheet}] ${c.title}`).join(" | "),
          r.practice.map((p) => `[${p.label}] ${p.title}`).join(" | "),
          r.dsa.map((d) => `[${d.difficulty}] ${d.title}`).join(" | "),
          r.career.join(" | "),
          r.checkpoint,
        ]
          .map(esc)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `switch-goal-master-sheet-${grandTotals.weeks}weeks.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      {/* Summary Stats Banner */}
      <div className="dp-command" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 28, alignItems: "center" }}>
          {[
            ["Total Weeks", String(grandTotals.weeks)],
            ["Theory Modules", String(grandTotals.concepts)],
            ["Practice / LLD / Build", String(grandTotals.practice)],
            ["DSA Problems", String(grandTotals.dsa)],
            ["Total Est. Hours", `${grandTotals.hrs.toFixed(1)}h`],
            ["Completed", `${grandTotals.done}/${grandTotals.items}`],
          ].map(([label, val]) => (
            <div key={label}>
              <div className="dp-ctrl-label" style={{ marginBottom: 4 }}>{label}</div>
              <div className="mono" style={{ fontSize: 22, fontWeight: 800, color: "#f5f2ea" }}>{val}</div>
            </div>
          ))}
        </div>
        <button type="button" className="dp-chip active" style={{ gap: 6, padding: "9px 14px" }} onClick={exportCsv}>
          <Download size={13} /> Export CSV (Excel)
        </button>
      </div>

      {/* Filters */}
      <div className="filter-bar">
        <div style={{ position: "relative", flex: "1 1 260px" }}>
          <Search size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--ink-muted)" }} />
          <input
            type="text"
            className="input-ed"
            style={{ width: "100%", paddingLeft: 30 }}
            placeholder="Search any topic across all 16 weeks (e.g. Kafka, HashMap, RAG, BookMyShow)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="select-ed" value={phaseFilter} onChange={(e) => setPhaseFilter(e.target.value)}>
          {phases.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
          <input type="checkbox" checked={includeExtra} onChange={(e) => setIncludeExtra(e.target.checked)} />
          Include Stretch &amp; Awareness
        </label>
        <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>{filtered.length} weeks shown</span>
      </div>

      {/* Spreadsheet Master Table */}
      <div className="table-wrap">
        <table className="ed-table" style={{ fontSize: 12.2 }}>
          <thead>
            <tr>
              <th style={{ width: 88 }}>Week</th>
              <th style={{ minWidth: 165 }}>Phase &amp; Theme</th>
              <th style={{ minWidth: 260 }}>Theory / Concepts (Click to open sheet)</th>
              <th style={{ minWidth: 230 }}>Practice (Java · SQL · LLD · Project)</th>
              <th style={{ minWidth: 200 }}>DSA Topics</th>
              <th style={{ minWidth: 190 }}>Career &amp; Checkpoint</th>
              <th style={{ width: 92, textAlign: "right" }}>Load / %</th>
              <th style={{ width: 84, textAlign: "right" }}>Pack</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const pct = r.totalItems > 0 ? Math.round((r.doneItems / r.totalItems) * 100) : 0;
              return (
                <tr key={r.week}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <div className="mono" style={{ fontWeight: 900, fontSize: 13 }}>W{String(r.week).padStart(2, "0")}</div>
                    <div className="mono" style={{ fontSize: 10, color: "var(--ink-muted)", marginTop: 2 }}>{formatShortDate(r.start)}</div>
                    <div className="mono" style={{ fontSize: 10, color: "var(--ink-muted)" }}>→ {formatShortDate(r.end)}</div>
                  </td>

                  <td>
                    <span className="badge badge-core" style={{ marginBottom: 5 }}>{r.phase}</span>
                    <div style={{ fontWeight: 800, fontSize: 13, lineHeight: 1.3 }}>{r.theme}</div>
                  </td>

                  <td>
                    {r.concepts.length === 0 ? (
                      <span style={{ color: "var(--ink-muted)" }}>—</span>
                    ) : (
                      <div style={{ display: "grid", gap: 4 }}>
                        {r.concepts.map((c, idx) => (
                          <button
                            key={`${c.sheetKey}-${idx}`}
                            type="button"
                            onClick={() => onOpenSkill(c.sheetKey)}
                            style={{
                              border: 0,
                              background: "none",
                              padding: 0,
                              textAlign: "left",
                              cursor: "pointer",
                              fontSize: 11.8,
                              lineHeight: 1.35,
                              color: c.status === "Completed" ? "var(--forest)" : "var(--ink)",
                              textDecoration: c.status === "Completed" ? "line-through" : "none",
                            }}
                          >
                            <strong className="mono" style={{ fontSize: 10, color: "var(--crimson)", marginRight: 4 }}>
                              [{c.sheet.split(" ")[0]}]
                            </strong>
                            {c.title}
                            {c.tier !== "Core" && (
                              <span className="mono" style={{ fontSize: 9.5, color: "var(--ink-muted)", marginLeft: 4 }}>
                                ({c.tier})
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>

                  <td>
                    {r.practice.length === 0 ? (
                      <span style={{ color: "var(--ink-muted)" }}>—</span>
                    ) : (
                      <div style={{ display: "grid", gap: 3 }}>
                        {r.practice.slice(0, 8).map((p, idx) => (
                          <div
                            key={`${p.label}-${idx}`}
                            style={{
                              fontSize: 11.5,
                              lineHeight: 1.35,
                              color: p.status === "Completed" ? "var(--forest)" : "#332f28",
                              textDecoration: p.status === "Completed" ? "line-through" : "none",
                            }}
                          >
                            <strong className="mono" style={{ fontSize: 9.5, color: "var(--ochre)", marginRight: 4 }}>
                              [{p.label}]
                            </strong>
                            {p.title}
                          </div>
                        ))}
                        {r.practice.length > 8 && (
                          <div className="mono" style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
                            + {r.practice.length - 8} more items (in Daily Pack / CSV)
                          </div>
                        )}
                      </div>
                    )}
                  </td>

                  <td>
                    {r.dsa.length === 0 ? (
                      <span style={{ color: "var(--ink-muted)" }}>Revision / light</span>
                    ) : (
                      <div style={{ display: "grid", gap: 3 }}>
                        {Array.from(new Set(r.dsa.map((d) => d.category))).map((cat) => {
                          const grp = r.dsa.filter((d) => d.category === cat);
                          const e = grp.filter((d) => d.difficulty === "Easy").length;
                          const m = grp.filter((d) => d.difficulty === "Medium").length;
                          const h = grp.filter((d) => d.difficulty === "Hard").length;
                          return (
                            <div key={cat} style={{ fontSize: 11.5, lineHeight: 1.35 }}>
                              <strong>{cat}</strong>{" "}
                              <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
                                ({grp.length}: {e ? `${e}E` : ""}{m ? ` ${m}M` : ""}{h ? ` ${h}H` : ""})
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </td>

                  <td>
                    <div style={{ display: "grid", gap: 4, fontSize: 11.5, lineHeight: 1.35 }}>
                      {r.career.slice(0, 4).map((c, idx) => (
                        <div key={idx} style={{ color: "#2d3540" }}>• {c}</div>
                      ))}
                      {r.career.length > 4 && (
                        <div className="mono" style={{ fontSize: 10, color: "var(--ink-muted)" }}>
                          + {r.career.length - 4} more STAR/action items
                        </div>
                      )}
                      {r.checkpoint && (
                        <div style={{ marginTop: 4, padding: "4px 7px", background: "var(--paper)", borderLeft: "2px solid var(--ochre)", fontSize: 11 }}>
                          <strong>Exit:</strong> {r.checkpoint}
                        </div>
                      )}
                    </div>
                  </td>

                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <div className="mono" style={{ fontWeight: 800 }}>{formatHrs(r.totalHrs)}</div>
                    <div className="mono" style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>{r.doneItems}/{r.totalItems} ({pct}%)</div>
                    <div className="bar-track" style={{ marginTop: 4 }}>
                      <div className={`bar-fill ${pct === 100 ? "forest" : pct > 0 ? "crimson" : ""}`} style={{ width: `${pct}%` }} />
                    </div>
                  </td>

                  <td style={{ textAlign: "right" }}>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: "5px 8px", fontSize: 10.5, whiteSpace: "nowrap" }}
                      onClick={() => onJumpToWeek(r.week)}
                    >
                      Open <ArrowRight size={11} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
