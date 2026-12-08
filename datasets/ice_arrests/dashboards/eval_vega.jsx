import React, { useEffect, useRef, useState } from "react";
import { Controls, Given, VegaChart, useQuery } from "@malloyyo/dashboard";

// Recall by criminality, Model A vs. Model B, drawn with <VegaChart>.
// Every number comes from the Malloy query (eval_vega.malloy); this file only
// formats values into text and draws them.

const A_COLOR = "#8a8a8a"; // Model A: neutral gray
const B_COLOR = "#257de0"; // Model B: the one accent

// ---- display formatting only ----
const pct = (v) => (v == null ? "–" : `${(v * 100).toFixed(1)}%`);
const ptsAbs = (v) => (v == null ? "–" : `${Math.abs(v * 100).toFixed(1)} pts`);
const int = (v) => (v == null ? "–" : Math.round(v).toLocaleString("en-US"));
const label = (c) => (c || "Unknown").replace(/^\d+\s+/, "");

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

// ---- Tooltip ----
// encoding.tooltip is an array. Every `field` is a column name from the
// recall_by_criminality query, exactly as Malloy returns it; Vega-Lite formats
// the values.
const T = {
  category: "Category",
  a: "Model A recall",
  b: "Model B recall",
  gap: "Gap (pts for Model B)",
  n: "n (people removed)",
};
const TOOLTIP = [
  { field: "criminality", type: "nominal", title: T.category },
  { field: "model_a_recall", type: "quantitative", title: T.a, format: ".1%" },
  { field: "model_b_recall", type: "quantitative", title: T.b, format: ".1%" },
  { field: "recall_gain_pts", type: "quantitative", title: T.gap, format: "+.1f" },
  { field: "eval_departed_count", type: "quantitative", title: T.n, format: "," },
];

const SPEC = {
  width: "container",
  height: { step: 22 },
  transform: [
    // One row per bar. Fold keeps every query column on each row, so the
    // tooltip fields are present on both the Model A and the Model B bar.
    { fold: ["model_a_recall", "model_b_recall"], as: ["measure", "recall"] },
    { calculate: "datum.measure === 'model_a_recall' ? 'Model A' : 'Model B'", as: "model" },
  ],
  encoding: {
    y: {
      field: "criminality", type: "nominal", title: null,
      sort: { field: "gain_rank", op: "min", order: "ascending" },
      axis: {
        labelFontSize: 13, labelLimit: 220, ticks: false, domain: false,
        // "2 Pending Criminal Charges" -> "Pending Criminal Charges"
        labelExpr: "slice(datum.label, indexof(datum.label, ' ') + 1)",
      },
    },
    yOffset: { field: "model", type: "nominal", sort: ["Model A", "Model B"] },
    x: {
      field: "recall", type: "quantitative", title: "Recall (share of people later removed that the model flagged)",
      scale: { domain: [0, 1], zero: true, nice: false },
      axis: { format: ".0%", values: [0, 0.25, 0.5, 0.75, 1], grid: true, titleFontWeight: "normal", titleColor: "#666" },
    },
    color: {
      field: "model", type: "nominal", title: null, legend: null,
      scale: { domain: ["Model A", "Model B"], range: [A_COLOR, B_COLOR] },
    },
    tooltip: TOOLTIP,
  },
  layer: [
    { mark: { type: "bar", cornerRadiusEnd: 3 } },
    {
      mark: { type: "text", align: "left", dx: 4, fontSize: 11.5 },
      encoding: { text: { field: "recall", type: "quantitative", format: ".1%" }, color: { value: "#555" } },
    },
  ],
  config: { view: { stroke: null }, axis: { labelColor: "#555", gridColor: "#e6e6e6" } },
};

// <VegaChart> runs Vega's built-in tooltip handler, which only writes the
// tooltip text ("Title: value" lines) into the chart container's native
// `title` attribute. Browsers rarely show a title that changes under a
// resting pointer, so the tooltip never appeared. This reads that attribute
// as Vega sets it, removes it (no double tooltip), and returns the values.
function useVegaTooltip(ref) {
  const [tip, setTip] = useState(null); // { values: {title: text}, x, y }
  const pos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const onMove = (e) => {
      const b = root.getBoundingClientRect();
      pos.current = { x: e.clientX - b.left, y: e.clientY - b.top };
      setTip((t) => (t ? { ...t, ...pos.current } : t));
    };
    const onLeave = () => setTip(null);
    const obs = new MutationObserver((records) => {
      for (const m of records) {
        const el = m.target;
        const text = el.getAttribute("title");
        if (text == null) continue; // our own removal below
        el.removeAttribute("title");
        if (!text) { setTip(null); continue; } // Vega's "hide"
        const values = {};
        for (const line of text.split("\n")) {
          const i = line.indexOf(": ");
          if (i > 0) values[line.slice(0, i)] = line.slice(i + 2);
        }
        setTip({ values, ...pos.current });
      }
    });
    obs.observe(root, { attributes: true, attributeFilter: ["title"], subtree: true });
    root.addEventListener("mousemove", onMove);
    root.addEventListener("mouseleave", onLeave);
    return () => {
      obs.disconnect();
      root.removeEventListener("mousemove", onMove);
      root.removeEventListener("mouseleave", onLeave);
    };
  }, [ref]);

  return tip;
}

// Lay out the Vega-formatted values as the Comparison tooltip.
function TooltipBody({ v }) {
  const gap = v[T.gap] || "";
  const gapText = gap.startsWith("-") || gap.startsWith("−") ? `+${gap.slice(1)} pts for Model A` : `${gap} pts for Model B`;
  return (
    <>
      <h4>{label(v[T.category])}</h4>
      <table><tbody>
        <tr><td>Model A recall</td><td>{v[T.a]}</td></tr>
        <tr><td>Model B recall</td><td>{v[T.b]}</td></tr>
        <tr><td>Gap</td><td>{gapText}</td></tr>
        <tr><td>n</td><td>{v[T.n]} people removed</td></tr>
      </tbody></table>
    </>
  );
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
.ev .chartwrap { position: relative; }
.ev .tip { position: absolute; z-index: 5; pointer-events: none; max-width: 300px; background: var(--dash-bg, #fff); color: var(--ink);
           border: 1px solid var(--edge); border-radius: 6px; box-shadow: 0 4px 14px rgba(0,0,0,.14); padding: 8px 10px; font-size: 12.5px; }
.ev .tip h4 { margin: 0 0 4px; font-size: 13px; }
.ev .tip table { border-collapse: collapse; }
.ev .tip td { padding: 1px 0; vertical-align: top; }
.ev .tip td:first-child { color: var(--muted); padding-right: 10px; white-space: nowrap; }
.ev .tip td:last-child { font-variant-numeric: tabular-nums; }
.ev .note { font-size: 12px; color: var(--muted); margin-top: 8px; }
.ev .err { color: var(--dash-danger, #c62828); }
`;

function Chart({ rows }) {
  const wrap = useRef(null);
  const tip = useVegaTooltip(wrap);
  const width = wrap.current ? wrap.current.clientWidth : 800;
  // Keep the box inside the card: flip to the left of the pointer near the right edge.
  const left = tip && tip.x > width - 320 ? tip.x - 300 - 12 : tip ? tip.x + 14 : 0;
  return (
    <div className="chartwrap" ref={wrap}>
      <VegaChart spec={SPEC} data={rows} />
      {tip && (
        <div className="tip" style={{ left: Math.max(0, left), top: tip.y + 14 }}>
          <TooltipBody v={tip.values} />
        </div>
      )}
    </div>
  );
}

export default function Dashboard({ givens }) {
  const { rows: raw, loading, error } = useQuery({ query: "recall_by_criminality", givens });
  const rows = raw || [];

  return (
    <div className="ev">
      <style>{css}</style>
      <p className="kicker">Recall by criminality · Vega-Lite</p>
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
          <Chart rows={rows} />
        ) : (
          !loading && <p className="note">No rows for these filters.</p>
        )}
        <p className="note">Categories sorted by Model B's recall gain over Model A. Hover a bar for details.</p>
      </div>
    </div>
  );
}
