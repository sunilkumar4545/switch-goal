"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ItemStatus, ResourceItem, TrackerState } from "@/data/types";

interface Props {
  state: TrackerState;
  onUpdateResource: (id: string, patch: Partial<ResourceItem>) => void;
}

export function ResearchView({ state, onUpdateResource }: Props) {
  const [sub, setSub] = useState<"market" | "companies" | "frequency" | "resources">("market");
  const [typeFilter, setTypeFilter] = useState("All");

  const statusCls = (s: ItemStatus) => (s === "Completed" ? "completed" : s === "In Progress" ? "in-progress" : "");

  const rankData = state.topicRanking.map((r) => ({
    topic: r.topic.slice(0, 22),
    All: Math.round(r.all * 100),
    Services: Math.round(r.services * 100),
    ProductGCC: Math.round(r.productGcc * 100),
  }));

  return (
    <div>
      <div className="section-head">
        <div>
          <p className="section-eyebrow">Sheets A, B, C &amp; K / Evidence &amp; Resources</p>
          <h2 className="section-title">
            Market intel &amp; <span className="serif-italic">verified</span> resources
          </h2>
          <p className="section-desc">
            2026–27 hiring findings, 24 real interview-format write-ups, the 20×17 topic frequency matrix, and 35 curated official docs and courses.
          </p>
        </div>
      </div>

      <div className="sub-tabs">
        <button type="button" className="sub-tab" data-active={sub === "market"} onClick={() => setSub("market")}>
          Market Data ({state.marketData.length})
        </button>
        <button type="button" className="sub-tab" data-active={sub === "companies"} onClick={() => setSub("companies")}>
          How Companies Ask ({state.companyInterviews.length})
        </button>
        <button type="button" className="sub-tab" data-active={sub === "frequency"} onClick={() => setSub("frequency")}>
          Topic Frequency Matrix
        </button>
        <button type="button" className="sub-tab" data-active={sub === "resources"} onClick={() => setSub("resources")}>
          Resources ({state.resources.length})
        </button>
      </div>

      <div key={sub} className="view-stage">
      {sub === "market" && (
        <div className="table-wrap">
          <table className="ed-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Category</th>
                <th>Finding</th>
                <th>What it means for you</th>
                <th>Source &amp; Date</th>
                <th>Confidence</th>
                <th>Link</th>
              </tr>
            </thead>
            <tbody>
              {state.marketData.map((m) => (
                <tr key={String(m.num)}>
                  <td className="mono" style={{ color: "var(--ink-muted)" }}>{m.num}</td>
                  <td><span className="badge badge-stretch">{m.category}</span></td>
                  <td style={{ fontWeight: 700, minWidth: 240 }}>{m.finding}</td>
                  <td style={{ minWidth: 220, color: "#cfd5e2" }}>{m.meaning}</td>
                  <td style={{ fontSize: 12 }}>
                    <div style={{ fontWeight: 600 }}>{m.source}</div>
                    <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)" }}>{m.date}</div>
                  </td>
                  <td>
                    <span className={`badge ${m.confidence === "High" ? "badge-done" : m.confidence === "Medium" ? "badge-should" : "badge-todo"}`}>
                      {m.confidence}
                    </span>
                  </td>
                  <td>
                    {m.url ? (
                      <a href={m.url} target="_blank" rel="noreferrer" className="mono" style={{ color: "var(--crimson)", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 }}>
                        Open <ExternalLink size={12} />
                      </a>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sub === "companies" && (
        <>
          <div className="filter-bar">
            {["All", "Product", "GCC", "Services"].map((t) => (
              <button
                key={t}
                type="button"
                className={typeFilter === t ? "btn-ink" : "btn-outline"}
                style={{ padding: "6px 12px", fontSize: 11 }}
                onClick={() => setTypeFilter(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="grid-2">
            {state.companyInterviews
              .filter((c) => typeFilter === "All" || c.type.toLowerCase().includes(typeFilter.toLowerCase()))
              .map((c) => (
                <div key={String(c.num)} className="panel" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 8 }}>
                      <div>
                        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>{c.company}</h3>
                        <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)", marginTop: 2 }}>
                          {c.city} · {c.level} · {c.period}
                        </div>
                      </div>
                      <span className={`badge ${c.type.includes("Product") ? "badge-core" : c.type.includes("GCC") ? "badge-should" : "badge-stretch"}`}>
                        {c.type}
                      </span>
                    </div>
                    <div style={{ marginBottom: 8, fontSize: 12.5 }}>
                      <strong>Rounds:</strong> {c.rounds}
                    </div>
                    <div style={{ fontSize: 12.5, lineHeight: 1.5, color: "#cfd5e2" }}>
                      <strong>Topics:</strong> {c.topics}
                    </div>
                  </div>
                  <div style={{ paddingTop: 10, borderTop: "1px solid var(--paper-border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 11.5 }}>
                    <span className="mono" style={{ color: "var(--ink-muted)" }}>{c.source}</span>
                    {c.url ? (
                      <a href={c.url} target="_blank" rel="noreferrer" className="mono" style={{ color: "var(--crimson)", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 }}>
                        Report <ExternalLink size={12} />
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
          </div>
        </>
      )}

      {sub === "frequency" && (
        <div style={{ display: "grid", gap: 24 }}>
          <div className="panel">
            <div className="detail-label">Services vs Product / GCC</div>
            <h3 style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 900 }}>Share of reported interviews asking each topic (%)</h3>
            <div style={{ width: "100%", height: 420 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rankData} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
                  <CartesianGrid stroke="#252936" strokeDasharray="2 2" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "#9aa2b2" }} />
                  <YAxis type="category" dataKey="topic" width={145} tick={{ fontSize: 11, fill: "#e4e8f0" }} />
                  <Tooltip contentStyle={{ background: "#08090c", border: "1px solid #2b3040", color: "#f2f4f8", fontSize: 12, fontFamily: "var(--font-code)" }} />
                  <Legend wrapperStyle={{ fontSize: 11, color: "#cfd5e2" }} />
                  <Bar dataKey="Services" fill="#d4af37" />
                  <Bar dataKey="ProductGCC" name="Product / GCC" fill="#e23636" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="table-wrap">
            <table className="ed-table" style={{ fontSize: 11.5 }}>
              <thead>
                <tr>
                  <th style={{ position: "sticky", left: 0, zIndex: 2 }}>Report</th>
                  <th>Type</th>
                  {state.interviewMatrixCols.map((col) => (
                    <th key={col} style={{ textAlign: "center", padding: "8px 6px", fontSize: 9.5, whiteSpace: "normal", minWidth: 66 }}>
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {state.interviewMatrix.map((row) => (
                  <tr key={String(row.num)}>
                    <td style={{ fontWeight: 700, whiteSpace: "nowrap", position: "sticky", left: 0, background: "var(--sheet)" }}>
                      {row.report}
                    </td>
                    <td>
                      <span className={`badge ${row.type.includes("Product") ? "badge-core" : "badge-stretch"}`}>
                        {row.type.includes("Product") ? "Prod/GCC" : "Services"}
                      </span>
                    </td>
                    {state.interviewMatrixCols.map((col) => (
                      <td key={col} style={{ textAlign: "center", fontSize: 14, color: row.hits[col] ? "var(--crimson)" : "#ddd8cc" }}>
                        {row.hits[col] ? "●" : "·"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sub === "resources" && (
        <div className="table-wrap">
          <table className="ed-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Topic</th>
                <th>Resource</th>
                <th>Type</th>
                <th>Cost</th>
                <th>Weeks</th>
                <th>Link</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {state.resources.map((r) => (
                <tr key={r.id}>
                  <td className="mono" style={{ color: "var(--ink-muted)" }}>{r.num}</td>
                  <td><span className="badge badge-stretch">{r.topic}</span></td>
                  <td style={{ fontWeight: 700 }}>{r.resource}</td>
                  <td style={{ fontSize: 12, color: "var(--ink-muted)" }}>{r.type}</td>
                  <td className="mono" style={{ fontSize: 11.5 }}>{r.cost}</td>
                  <td className="mono" style={{ fontSize: 11.5 }}>{r.weeks}</td>
                  <td>
                    {r.url ? (
                      <a href={r.url} target="_blank" rel="noreferrer" className="mono" style={{ color: "var(--crimson)", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 }}>
                        Open <ExternalLink size={12} />
                      </a>
                    ) : "—"}
                  </td>
                  <td>
                    <select
                      className={`status-select ${statusCls(r.status)}`}
                      value={r.status}
                      onChange={(e) => onUpdateResource(r.id, { status: e.target.value as ItemStatus })}
                    >
                      <option value="Not Started">Not Started</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </div>
  );
}
