"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  ApplicationEntry,
  MockInterview,
  OfferSlot,
  StarStory,
  TargetCompany,
  TrackerState,
} from "@/data/types";
import { computeOfferTotals } from "@/lib/calculations";

interface Props {
  state: TrackerState;
  onUpdateCompany: (id: string, patch: Partial<TargetCompany>) => void;
  onAddApplication: (entry: ApplicationEntry) => void;
  onUpdateApplication: (id: string, patch: Partial<ApplicationEntry>) => void;
  onDeleteApplication: (id: string) => void;
  onAddMock: (entry: MockInterview) => void;
  onUpdateMock: (id: string, patch: Partial<MockInterview>) => void;
  onDeleteMock: (id: string) => void;
  onUpdateStar: (id: string, patch: Partial<StarStory>) => void;
  onUpdateOffer: (id: string, patch: Partial<OfferSlot>) => void;
  onUpdateCriterionWeight: (key: string, weight: number) => void;
}

const APP_STAGES = [
  "Applied",
  "OA",
  "Tech R1",
  "Tech R2",
  "Machine coding",
  "HLD",
  "Hiring manager",
  "HR",
  "Offer",
  "Rejected",
];

export function PipelineView({
  state,
  onUpdateCompany,
  onAddApplication,
  onUpdateApplication,
  onDeleteApplication,
  onAddMock,
  onUpdateMock,
  onDeleteMock,
  onUpdateStar,
  onUpdateOffer,
  onUpdateCriterionWeight,
}: Props) {
  const [sub, setSub] = useState<"targets" | "apps" | "mocks" | "stars" | "offers">("targets");
  const [cityFilter, setCityFilter] = useState("All");
  const [tierFilter, setTierFilter] = useState("All");

  const cities = ["All", "Hyderabad", "Bengaluru", "Visakhapatnam", "India"];

  const addBlankApp = () => {
    onAddApplication({
      id: `app-${Date.now()}`,
      company: "New Company",
      role: "Backend Engineer",
      city: "Hyderabad",
      source: "Referral",
      dateApplied: new Date().toISOString().slice(0, 10),
      referrer: "",
      stage: "Applied",
      nextStep: "",
      nextStepDate: "",
      expectedCtc: null,
      offeredCtc: null,
      noticeNotes: "",
      notes: "",
    });
  };

  const addBlankMock = () => {
    onAddMock({
      id: `mock-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      type: "DSA / Java",
      partner: "",
      durationMin: 45,
      topic: "",
      score: null,
      wentWell: "",
      gaps: "",
      actionItems: "",
      retestDate: "",
    });
  };

  const offerCalcs = state.offerCompare.offers.map((o) => ({
    offer: o,
    ...computeOfferTotals(o, state.offerCompare.criteria),
  }));
  const weightSum = state.offerCompare.criteria.reduce((s, c) => s + (Number(c.weight) || 0), 0);

  return (
    <div>
      <div className="section-head">
        <div>
          <p className="section-eyebrow">Sheets F, G, H, I &amp; J / Career Pipeline</p>
          <h2 className="section-title">
            Companies, loops &amp; <span className="serif-italic">offers</span>
          </h2>
          <p className="section-desc">
            Manage your target list, live applications funnel, mock interviews, 8 STAR stories, and weighted offer comparator.
          </p>
        </div>
      </div>

      <div className="sub-tabs">
        <button type="button" className="sub-tab" data-active={sub === "targets"} onClick={() => setSub("targets")}>
          Target Companies ({state.targetCompanies.length})
        </button>
        <button type="button" className="sub-tab" data-active={sub === "apps"} onClick={() => setSub("apps")}>
          Applications ({state.applications.filter((a) => !a.isExample).length})
        </button>
        <button type="button" className="sub-tab" data-active={sub === "mocks"} onClick={() => setSub("mocks")}>
          Mock Interviews ({state.mockInterviews.filter((m) => !m.isExample).length})
        </button>
        <button type="button" className="sub-tab" data-active={sub === "stars"} onClick={() => setSub("stars")}>
          STAR Stories ({state.starStories.filter((s) => !s.isExample && s.rehearsed).length}/8)
        </button>
        <button type="button" className="sub-tab" data-active={sub === "offers"} onClick={() => setSub("offers")}>
          Offer Compare
        </button>
      </div>

      <div key={sub} className="view-stage">
      {sub === "targets" && (
        <>
          <div className="filter-bar">
            {cities.map((c) => (
              <button
                key={c}
                type="button"
                className={cityFilter === c ? "btn-ink" : "btn-outline"}
                style={{ padding: "6px 11px", fontSize: 11 }}
                onClick={() => setCityFilter(c)}
              >
                {c}
              </button>
            ))}
            <select className="select-ed" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
              <option value="All">All Tiers</option>
              <option value="A">Tier A</option>
              <option value="B">Tier B</option>
              <option value="C">Tier C</option>
            </select>
          </div>
          <div className="table-wrap">
            <table className="ed-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Company</th>
                  <th>City / Type</th>
                  <th>Tier</th>
                  <th>Indicative Band</th>
                  <th>Referral Contact</th>
                  <th>Stage</th>
                  <th>Last Action</th>
                </tr>
              </thead>
              <tbody>
                {state.targetCompanies
                  .filter((c) => (cityFilter === "All" || c.city.toLowerCase().includes(cityFilter.toLowerCase())) && (tierFilter === "All" || c.tier === tierFilter))
                  .map((c) => (
                    <tr key={c.id}>
                      <td className="mono" style={{ color: "var(--ink-muted)" }}>{c.num}</td>
                      <td>
                        <div style={{ fontWeight: 800 }}>{c.company}</div>
                        <div style={{ fontSize: 11.5, color: "var(--ink-muted)", maxWidth: 300 }}>{c.hiringNote}</div>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div style={{ fontWeight: 600 }}>{c.city}</div>
                        <div style={{ color: "var(--ink-muted)" }}>{c.type}</div>
                      </td>
                      <td>
                        <span className={`badge ${c.tier === "A" ? "badge-must" : c.tier === "B" ? "badge-should" : "badge-stretch"}`}>
                          {c.tier}
                        </span>
                      </td>
                      <td className="mono" style={{ fontSize: 11.5, maxWidth: 180 }}>{c.band}</td>
                      <td>
                        <input
                          type="text"
                          className="input-ed"
                          style={{ width: 150, padding: "4px 7px", fontSize: 12 }}
                          placeholder="Name / LinkedIn"
                          value={c.referralContact}
                          onChange={(e) => onUpdateCompany(c.id, { referralContact: e.target.value })}
                        />
                      </td>
                      <td>
                        <select
                          className="status-select"
                          value={c.stage}
                          onChange={(e) => onUpdateCompany(c.id, { stage: e.target.value })}
                        >
                          {["Not started", "Researching", "Referral asked", "Applied", "Interviewing", "Offer", "Closed"].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="text"
                          className="input-ed"
                          style={{ width: 140, padding: "4px 7px", fontSize: 12 }}
                          placeholder="Action / date"
                          value={c.lastAction}
                          onChange={(e) => onUpdateCompany(c.id, { lastAction: e.target.value })}
                        />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {sub === "apps" && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
              Row 1 (italic) is the Excel example row. Add your live applications below.
            </span>
            <button type="button" className="btn-ink" onClick={addBlankApp}>
              <Plus size={14} /> Add Application
            </button>
          </div>
          <div className="table-wrap">
            <table className="ed-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Role</th>
                  <th>City</th>
                  <th>Source</th>
                  <th>Applied</th>
                  <th>Stage</th>
                  <th>Next Step</th>
                  <th>Exp CTC</th>
                  <th>Offer CTC</th>
                  <th>Notes</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {state.applications.map((a) => (
                  <tr key={a.id} className={a.isExample ? "is-example" : undefined}>
                    <td><input className="input-ed" style={{ width: 135, padding: "4px 7px" }} value={a.company} onChange={(e) => onUpdateApplication(a.id, { company: e.target.value })} disabled={a.isExample} /></td>
                    <td><input className="input-ed" style={{ width: 130, padding: "4px 7px" }} value={a.role} onChange={(e) => onUpdateApplication(a.id, { role: e.target.value })} disabled={a.isExample} /></td>
                    <td><input className="input-ed" style={{ width: 95, padding: "4px 7px" }} value={a.city} onChange={(e) => onUpdateApplication(a.id, { city: e.target.value })} disabled={a.isExample} /></td>
                    <td><input className="input-ed" style={{ width: 90, padding: "4px 7px" }} value={a.source} onChange={(e) => onUpdateApplication(a.id, { source: e.target.value })} disabled={a.isExample} /></td>
                    <td><input type="date" className="input-ed mono" style={{ padding: "4px 6px", fontSize: 11 }} value={a.dateApplied} onChange={(e) => onUpdateApplication(a.id, { dateApplied: e.target.value })} disabled={a.isExample} /></td>
                    <td>
                      <select className="status-select" value={a.stage} onChange={(e) => onUpdateApplication(a.id, { stage: e.target.value })} disabled={a.isExample}>
                        {APP_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                    </td>
                    <td><input className="input-ed" style={{ width: 120, padding: "4px 7px" }} value={a.nextStep} onChange={(e) => onUpdateApplication(a.id, { nextStep: e.target.value })} disabled={a.isExample} /></td>
                    <td><input type="number" className="input-ed input-num" style={{ width: 64, padding: "4px 6px" }} value={a.expectedCtc ?? ""} onChange={(e) => onUpdateApplication(a.id, { expectedCtc: e.target.value === "" ? null : Number(e.target.value) })} disabled={a.isExample} /></td>
                    <td><input type="number" className="input-ed input-num" style={{ width: 64, padding: "4px 6px" }} value={a.offeredCtc ?? ""} onChange={(e) => onUpdateApplication(a.id, { offeredCtc: e.target.value === "" ? null : Number(e.target.value) })} disabled={a.isExample} /></td>
                    <td><input className="input-ed" style={{ width: 130, padding: "4px 7px" }} value={a.notes} onChange={(e) => onUpdateApplication(a.id, { notes: e.target.value })} disabled={a.isExample} /></td>
                    <td>
                      {!a.isExample && (
                        <button type="button" aria-label="Delete application" onClick={() => onDeleteApplication(a.id)} style={{ border: 0, background: "none", cursor: "pointer", color: "var(--crimson)" }}>
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {sub === "mocks" && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
              Plan: Mock #1 W4 · #2 W9 · #3 W11 · #4–6 W13–15
            </span>
            <button type="button" className="btn-ink" onClick={addBlankMock}>
              <Plus size={14} /> Log Mock Interview
            </button>
          </div>
          <div style={{ display: "grid", gap: 14 }}>
            {state.mockInterviews.map((m) => (
              <div key={m.id} className="panel" style={{ background: m.isExample ? "#f2efe8" : "var(--sheet)" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                    {m.isExample && <span className="badge badge-stretch">EXAMPLE</span>}
                    <input type="date" className="input-ed mono" value={m.date} disabled={m.isExample} onChange={(e) => onUpdateMock(m.id, { date: e.target.value })} />
                    <input className="input-ed" placeholder="Type (DSA, LLD, Spring)" value={m.type} disabled={m.isExample} onChange={(e) => onUpdateMock(m.id, { type: e.target.value })} />
                    <input className="input-ed" placeholder="Partner / Platform" value={m.partner} disabled={m.isExample} onChange={(e) => onUpdateMock(m.id, { partner: e.target.value })} />
                    <label className="mono" style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 5 }}>
                      Score:
                      <input type="number" min={1} max={10} className="input-ed input-num" style={{ width: 56 }} value={m.score ?? ""} disabled={m.isExample} onChange={(e) => onUpdateMock(m.id, { score: e.target.value === "" ? null : Number(e.target.value) })} />
                      /10
                    </label>
                  </div>
                  {!m.isExample && (
                    <button type="button" className="btn-outline" style={{ padding: "6px 10px", color: "var(--crimson)" }} onClick={() => onDeleteMock(m.id)}>
                      <Trash2 size={13} /> Delete
                    </button>
                  )}
                </div>
                <div className="grid-3" style={{ gap: 12 }}>
                  <label style={{ display: "grid", gap: 4, fontSize: 11.5, fontWeight: 700 }}>
                    Topic / Question
                    <textarea rows={2} className="textarea-ed" disabled={m.isExample} value={m.topic} onChange={(e) => onUpdateMock(m.id, { topic: e.target.value })} />
                  </label>
                  <label style={{ display: "grid", gap: 4, fontSize: 11.5, fontWeight: 700 }}>
                    What Went Well
                    <textarea rows={2} className="textarea-ed" disabled={m.isExample} value={m.wentWell} onChange={(e) => onUpdateMock(m.id, { wentWell: e.target.value })} />
                  </label>
                  <label style={{ display: "grid", gap: 4, fontSize: 11.5, fontWeight: 700 }}>
                    Gaps &amp; Action Items
                    <textarea rows={2} className="textarea-ed" disabled={m.isExample} value={m.gaps} onChange={(e) => onUpdateMock(m.id, { gaps: e.target.value })} />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {sub === "stars" && (
        <div style={{ display: "grid", gap: 16 }}>
          {state.starStories.map((s) => (
            <div key={s.id} className="panel" style={{ background: s.isExample ? "#f2efe8" : "var(--sheet)" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 12 }}>
                <div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 4 }}>
                    <span className="badge badge-core">{s.isExample ? "EXAMPLE" : `STORY #${s.num}`}</span>
                    {s.rehearsed && <span className="badge badge-done">Rehearsed</span>}
                  </div>
                  <h3 style={{ margin: "0 0 4px", fontSize: 17, fontWeight: 900 }}>{s.prompt}</h3>
                  <p style={{ margin: 0, fontSize: 12, color: "var(--ink-muted)" }}>{s.whyAsked}</p>
                </div>
                {!s.isExample && (
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
                    <input type="checkbox" checked={s.rehearsed} onChange={(e) => onUpdateStar(s.id, { rehearsed: e.target.checked })} />
                    Rehearsed aloud
                  </label>
                )}
              </div>
              <div className="grid-4" style={{ gap: 10 }}>
                {(["situation", "task", "action", "result"] as const).map((field) => (
                  <label key={field} style={{ display: "grid", gap: 4 }}>
                    <span className="detail-label" style={{ marginBottom: 0 }}>{field}</span>
                    <textarea
                      rows={3}
                      className="textarea-ed"
                      disabled={s.isExample}
                      placeholder={field === "result" ? "Quantify with numbers..." : `Write ${field}...`}
                      value={s[field]}
                      onChange={(e) => onUpdateStar(s.id, { [field]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {sub === "offers" && (
        <div>
          <div className={`capacity-alert ${Math.abs(weightSum - 1) < 0.001 ? "ok" : "short"}`}>
            <span>Criteria weights check (must equal 100%)</span>
            <strong>{Math.round(weightSum * 100)}%</strong>
          </div>
          <div className="table-wrap">
            <table className="ed-table">
              <thead>
                <tr>
                  <th style={{ minWidth: 230 }}>Criteria (LPA)</th>
                  <th style={{ width: 90, textAlign: "right" }}>Weight</th>
                  {offerCalcs.map(({ offer }) => (
                    <th key={offer.id} style={{ minWidth: 155 }}>{offer.slot}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(["company", "city", "role"] as const).map((field) => (
                  <tr key={field}>
                    <td style={{ fontWeight: 700, textTransform: "capitalize" }}>{field}</td>
                    <td />
                    {offerCalcs.map(({ offer }) => (
                      <td key={offer.id}>
                        <input
                          className="input-ed"
                          style={{ width: "100%", padding: "5px 7px" }}
                          value={offer[field]}
                          disabled={offer.isExample}
                          onChange={(e) => onUpdateOffer(offer.id, { [field]: e.target.value })}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
                {([
                  ["fixed", "Fixed CTC (LPA)"],
                  ["variable", "Variable / Annual Bonus"],
                  ["joiningBonus", "Joining Bonus (one-time)"],
                  ["esop", "ESOP / RSU (annualised)"],
                  ["noticeBuyout", "Notice Buyout Reimbursed"],
                ] as const).map(([field, label]) => (
                  <tr key={field}>
                    <td style={{ fontWeight: 600 }}>{label}</td>
                    <td />
                    {offerCalcs.map(({ offer }) => (
                      <td key={offer.id}>
                        <input
                          type="number"
                          step={0.5}
                          className="input-ed input-num"
                          style={{ width: "100%", padding: "5px 7px" }}
                          value={offer[field]}
                          disabled={offer.isExample}
                          onChange={(e) => onUpdateOffer(offer.id, { [field]: Number(e.target.value) || 0 })}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
                <tr style={{ background: "var(--paper)" }}>
                  <td style={{ fontWeight: 900 }}>Year-1 Total Comp (LPA)</td>
                  <td />
                  {offerCalcs.map(({ offer, year1Total }) => (
                    <td key={offer.id} className="mono" style={{ fontWeight: 900, fontSize: 15, textAlign: "right" }}>
                      ₹{year1Total.toFixed(1)}
                    </td>
                  ))}
                </tr>
                <tr style={{ background: "var(--paper)" }}>
                  <td style={{ fontWeight: 900 }}>Steady-State Comp (LPA)</td>
                  <td />
                  {offerCalcs.map(({ offer, steadyState }) => (
                    <td key={offer.id} className="mono" style={{ fontWeight: 900, fontSize: 15, textAlign: "right", color: "var(--forest)" }}>
                      ₹{steadyState.toFixed(1)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td colSpan={6} style={{ background: "var(--ink)", color: "var(--ink-text)", fontFamily: "var(--font-code)", fontSize: 10.5, letterSpacing: ".1em", textTransform: "uppercase" }}>
                    Fit Scorecard (Rate 1–5)
                  </td>
                </tr>
                {state.offerCompare.criteria.map((cr) => (
                  <tr key={cr.key}>
                    <td>{cr.label}</td>
                    <td style={{ textAlign: "right" }}>
                      <input
                        type="number"
                        step={0.05}
                        min={0}
                        max={1}
                        className="input-ed input-num"
                        style={{ width: 68, padding: "4px 6px" }}
                        value={cr.weight}
                        onChange={(e) => onUpdateCriterionWeight(cr.key, Number(e.target.value) || 0)}
                      />
                    </td>
                    {offerCalcs.map(({ offer }) => (
                      <td key={offer.id}>
                        <input
                          type="number"
                          min={0}
                          max={5}
                          step={1}
                          className="input-ed input-num"
                          style={{ width: "100%", padding: "4px 6px" }}
                          value={offer.scores[cr.key] ?? 0}
                          disabled={offer.isExample}
                          onChange={(e) =>
                            onUpdateOffer(offer.id, {
                              scores: { ...offer.scores, [cr.key]: Math.max(0, Math.min(5, Number(e.target.value) || 0)) },
                            })
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
                <tr style={{ background: "var(--ochre-bg)" }}>
                  <td style={{ fontWeight: 900 }}>Weighted Fit Score (/ 5.0)</td>
                  <td className="mono" style={{ textAlign: "right", fontWeight: 700 }}>{Math.round(weightSum * 100)}%</td>
                  {offerCalcs.map(({ offer, weightedFit }) => (
                    <td key={offer.id} className="mono" style={{ fontWeight: 900, fontSize: 16, textAlign: "right", color: "var(--ink)" }}>
                      {weightedFit.toFixed(2)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mono" style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 12, lineHeight: 1.6 }}>
            {state.offerCompare.note}
          </p>
        </div>
      )}
      </div>
    </div>
  );
}
