import React, { useEffect, useRef } from "react";
import Plotly from "plotly.js-dist-min";
import { Controls, Given, useQuery } from "@malloyyo/dashboard";

// Recall by criminality, Model A vs. Model B, drawn with Plotly.
// Every number comes from the Malloy query (eval_plotly.malloy); this file only
// formats values into text and draws them.

const A_COLOR = "#8a8a8a"; // Model A: neutral gray
const B_COLOR = "#257de0"; // Model B: the one accent

// ---- display formatting only ----
const pct = (v) => (v == null ? "–" : `${(v * 100).toFixed(1)}%`);
const ptsAbs = (v) => (v == null ? "–" : `${Math.abs(v * 100).toFixed(1)} pts`);
const int = (v) => (v == null ? "–" : Math.round(v).toLocaleString("en-US"));
const label = (c) => (c || "Unknown").replace(/^\d+\s+/, "");
const gapText = (g) =>
  g == null ? "–" : g >= 0 ? `+${ptsAbs(g)} for Model B` : `+${ptsAbs(g)} for Model A`;

// Action title: the takeaway for whatever the filters select.
function actionTitle(rows) {
  if (!rows.length) return "No people later removed match these filters";
  const r = rows[0]; // sorted by recall_gain desc in Malloy
  if (r.overall_recall_gain == null) return "Not enough removed people here to compare the models";
  if (r.overall_recall_gain <= 0)
    return `Model B does not beat Model A here: ${pct(r.overall_model_b_recall)} vs. ${pct(r.overall_model_a_recall)} recall`;
  const top = rows.length > 1 ? `, with the biggest gain in ${label(r.criminality)} (+${ptsAbs(r.recall_gain)})` : "";
  return `Model B reaches ${int(r.total_people_gained)} more people who were later removed (${pct(r.overall_model_b_recall)} vs. ${pct(r.overall_model_a_recall)} recall)${top}`;
}

// Escape text for Plotly's HTML-ish hover labels.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function hoverHtml(r) {
  return [
    `<b>${esc(label(r.criminality))}</b>`,
    `Model A recall: ${pct(r.model_a_recall)}`,
    `Model B recall: ${pct(r.model_b_recall)}`,
    `Gap: ${gapText(r.recall_gain)}`,
    `n = ${int(r.eval_departed_count)} people removed`,
  ].join("<br>");
}

function buildFigure(rows) {
  const cats = rows.map((r) => label(r.criminality));
  const text = rows.map(hoverHtml);
  const trace = (name, key, color) => ({
    type: "bar",
    orientation: "h",
    name,
    y: cats,
    x: rows.map((r) => r[key]),
    marker: { color },
    text: rows.map((r) => pct(r[key])),
    textposition: "outside",
    cliponaxis: false,
    textfont: { size: 11.5, color: "#555" },
    customdata: text,
    hovertemplate: "%{customdata}<extra></extra>",
  });
  return {
    // The y axis is reversed (below) so the highest-gain category, first in
    // the Malloy order, sits on top, with Model A's bar above Model B's.
    data: [trace("Model A: final order", "model_a_recall", A_COLOR), trace("Model B: final order or custodial arrest", "model_b_recall", B_COLOR)],
    layout: {
      barmode: "group",
      bargap: 0.35,
      bargroupgap: 0.08,
      height: 90 + rows.length * 64,
      margin: { l: 200, r: 56, t: 8, b: 48 },
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      font: { family: "system-ui, -apple-system, Segoe UI, sans-serif", size: 13, color: "#333" },
      showlegend: false,
      xaxis: {
        range: [0, 1], tickformat: ".0%", tickvals: [0, 0.25, 0.5, 0.75, 1],
        gridcolor: "#e6e6e6", zeroline: true, zerolinecolor: "#bbb", fixedrange: true,
        title: { text: "Recall (share of people later removed that the model flagged)", font: { size: 12, color: "#666" } },
      },
      yaxis: { autorange: "reversed", categoryorder: "array", categoryarray: cats, ticksuffix: "  ", fixedrange: true },
      hoverlabel: { bgcolor: "#fff", bordercolor: "#ccc", font: { size: 12.5, color: "#191919" }, align: "left" },
    },
    config: { displayModeBar: false, responsive: true },
  };
}

const css = `
.ev { --edge: var(--dash-border, #e4e6eb); --surface: var(--dash-panel-bg, #fff);
      --ink: var(--dash-fg, #191919); --muted: var(--dash-muted, #666);
      max-width: 980px; margin: 0 auto; padding: 20px 24px 40px; color: var(--ink); }
.ev .kicker { font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; margin: 0 0 4px; }
.ev h1 { font-size: 21px; line-height: 1.3; margin: 0 0 6px; }
.ev .sub { font-size: 13px; color: var(--muted); margin: 0 0 14px; }
.ev .card { border: 1px solid var(--edge); background: var(--surface); border-radius: var(--dash-radius, 8px); padding: 14px 16px; margin-top: 14px; }
.ev .legend { display: flex; gap: 16px; flex-wrap: wrap; font-size: 13px; color: var(--muted); margin-bottom: 8px; }
.ev .sw { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
.ev .note { font-size: 12px; color: var(--muted); margin-top: 8px; }
.ev .err { color: var(--dash-danger, #c62828); }
`;

function PlotlyBars({ rows }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { data, layout, config } = buildFigure(rows);
    Plotly.react(el, data, layout, config);
  }, [rows]);
  useEffect(() => {
    const el = ref.current;
    return () => { if (el) Plotly.purge(el); };
  }, []);
  return <div ref={ref} style={{ width: "100%" }} />;
}

export default function Dashboard({ givens }) {
  const { rows: raw, loading, error } = useQuery({ query: "recall_by_criminality", givens });
  const rows = raw || [];

  return (
    <div className="ev">
      <style>{css}</style>
      <p className="kicker">Recall by criminality · Plotly</p>
      <h1>{loading && !rows.length ? "Loading…" : actionTitle(rows)}</h1>
      <p className="sub">
        Recall = share of people who were later removed that the model flagged. Model A flags a final order of
        removal; Model B flags a final order or a custodial arrest. Evaluation set: arrests before 2026.
      </p>
      <Controls>
        <Given name="AREA" />
        <Given name="COUNTRIES" />
        <Given name="CRIMINALITY" />
      </Controls>
      <div className="card">
        <div className="legend">
          <span><span className="sw" style={{ background: A_COLOR }} />Model A: final order</span>
          <span><span className="sw" style={{ background: B_COLOR }} />Model B: final order or custodial arrest</span>
        </div>
        {error ? (
          <p className="err">{String(error.message || error)}</p>
        ) : rows.length ? (
          <PlotlyBars rows={rows} />
        ) : (
          !loading && <p className="note">No rows for these filters.</p>
        )}
        <p className="note">Categories sorted by Model B's recall gain over Model A. Hover a bar for details.</p>
      </div>
    </div>
  );
}
