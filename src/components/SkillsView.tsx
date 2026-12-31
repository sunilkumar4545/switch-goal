"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Search } from "lucide-react";
import type { ItemStatus, SkillItem, TrackerState } from "@/data/types";
import { getSkillStats } from "@/lib/calculations";

interface Props {
  state: TrackerState;
  selectedSkillKey: string;
  onSelectSkill: (key: string) => void;
  onUpdateItem: (skillKey: string, itemId: string, patch: Partial<SkillItem>) => void;
}

export function SkillsView({ state, selectedSkillKey, onSelectSkill, onUpdateItem }: Props) {
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [weekFilter, setWeekFilter] = useState("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);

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

  return (
    <div>
      <div className="section-head">
        <div>
          <p className="section-eyebrow">Sheets 01–22 / Curriculum &amp; Practice</p>
          <h2 className="section-title">
            409 items across <span className="serif-italic">22 tracks</span>
          </h2>
          <p className="section-desc">
            Select a track on the left. Click any row to read subtopics, frequently asked interview questions, practice tasks, and save your own notes.
          </p>
        </div>
      </div>

      <div className="skills-layout">
        {/* Left Rail */}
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

        {/* Right Detail Panel */}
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
                  <div key={item.id} style={{ background: isOpen ? "#faf7f0" : undefined }}>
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
    </div>
  );
}
