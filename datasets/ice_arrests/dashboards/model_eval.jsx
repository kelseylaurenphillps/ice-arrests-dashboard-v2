import React from "react";
import { Controls, Given, VegaChart, useQuery } from "@malloyyo/dashboard";

// Model A = neutral gray, Model B = one accent (validated: CVD ΔE ≥ 15, ≥ 3:1 contrast, light + dark).
const A_COLOR = "#8a8a8a";
const B_COLOR = "#257de0";
const MODEL_SCALE = { domain: ["Model A", "Model B"], range: [A_COLOR, B_COLOR] };

// ---- display formatting only (no new metrics) ----
const pct = (v) => (v == null ? "–" : `${(v * 100).toFixed(1)}%`);
const pts = (v) => (v == null ? "–" : `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(1)} pts`);
const int = (v) => (v == null ? "–" : Math.round(v).toLocaleString("en-US"));
const signedInt = (v) => (v == null ? "–" : `${v >= 0 ? "+" : "−"}${Math.abs(Math.round(v)).toLocaleString("en-US")}`);
const f1 = (v) => (v == null ? "–" : v.toFixed(3));
const signedF1 = (v) => (v == null ? "–" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(3)}`);
const label = (c) => (c || "").replace(/^\d+\s+/, ""); // "2 Pending Criminal Charges" -> "Pending Criminal Charges"
const areaName = (a) => (a || "Unknown").replace(/ Area of Responsibility$/, ""); // "Miami Area of Responsibility" -> "Miami"
// A share in words: 0.885 -> "about 9 in 10".
const inTen = (p) => {
  if (p == null) return "–";
  const n = Math.round(p * 10);
  return n >= 10 ? "nearly all" : n <= 0 ? "fewer than 1 in 10" : `about ${n} in 10`;
};

// ---- one plain-English sentence under each KPI card (built from the numbers on screen) ----
const explain = {
  precision: (r) =>
    `${pct(r.model_a_precision)} = ${inTen(r.model_a_precision)} people Model A flags are later removed; for Model B, ${pct(r.model_b_precision)} = ${inTen(r.model_b_precision)}.`,
  recall: (r) =>
    `${pct(r.model_b_recall)} = Model B flags ${inTen(r.model_b_recall)} of the people who are later removed; Model A flags ${pct(r.model_a_recall)}, ${inTen(r.model_a_recall)}.`,
  f1: (r) => {
    const g = r.f1_gap;
    if (g == null) return "Not enough data to compare the balance of the two models.";
    const both = `Model B ${f1(r.model_b_f1)} vs. Model A ${f1(r.model_a_f1)}`;
    if (Math.abs(g) < 0.005) return `${both}: the two models are about even once precision and recall are weighed together.`;
    const who = g > 0 ? "Model B" : "Model A";
    const how = Math.abs(g) < 0.03 ? "slightly better" : "better";
    return `${both}: ${who} balances finding people and avoiding wrong flags ${how}.`;
  },
  missed: (r) => {
    const g = r.missed_gap;
    if (g == null) return "Not enough data to count missed people.";
    return g <= 0
      ? `${int(r.model_a_missed)} people later removed were never flagged by Model A; Model B cuts that to ${int(r.model_b_missed)}, ${int(-g)} fewer.`
      : `${int(r.model_a_missed)} people later removed were never flagged by Model A; Model B misses ${int(g)} more (${int(r.model_b_missed)}).`;
  },
  base: (r) =>
    `${pct(r.base_rate)} = ${inTen(r.base_rate)} evaluated arrests end in removal, so a model's flags have to beat that to add anything.`,
};

const css = `
.me { --edge: var(--dash-border, #e4e6eb); --surface: var(--dash-panel-bg, #fff);
      --ink: var(--dash-fg, #191919); --muted: var(--dash-muted, #666);
      max-width: 1180px; margin: 0 auto; padding: 20px 24px 40px; color: var(--ink); }
.me h1 { font-size: 22px; margin: 0 0 4px; }
.me .lede { font-size: 15px; margin: 0 0 14px; color: var(--ink); }
.me .sub { font-size: 13px; color: var(--muted); margin: 0 0 14px; }
.me .legend { display: flex; gap: 18px; font-size: 13px; color: var(--muted); margin: 10px 0 14px; flex-wrap: wrap; }
.me .sw { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
.me .kpis { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px; }
.me .card { border: 1px solid var(--edge); background: var(--surface); border-radius: var(--dash-radius, 8px); padding: 12px 14px; }
.me .card h3 { font-size: 13px; margin: 0 0 2px; font-weight: 600; }
.me .card .def { font-size: 11.5px; color: var(--muted); margin: 0 0 8px; min-height: 30px; }
.me .row { display: flex; justify-content: space-between; align-items: baseline; font-size: 13px; margin: 2px 0; }
.me .row b { font-size: 18px; font-variant-numeric: tabular-nums; }
.me .gap { border-top: 1px solid var(--edge); margin-top: 8px; padding-top: 6px; font-size: 12.5px; }
.me .gap b { font-variant-numeric: tabular-nums; }
.me .bench { font-size: 11.5px; color: var(--muted); margin-top: 6px; }
.me .explain { font-size: 12px; line-height: 1.4; color: var(--ink); margin: 8px 0 0; padding-top: 8px; border-top: 1px dashed var(--edge); }
.me .tradeoff { border: 1px solid var(--edge); border-radius: var(--dash-radius, 8px); margin: 0 0 14px; padding: 10px 14px 10px 20px;
                font-size: 13.5px; line-height: 1.5;
                /* left edge: Model A gray over Model B blue */
                background: linear-gradient(#8a8a8a, #8a8a8a) left top / 5px 50% no-repeat,
                            linear-gradient(#257de0, #257de0) left bottom / 5px 50% no-repeat,
                            var(--surface); }
.me .tradeoff h3 { font-size: 13px; margin: 0 0 4px; }
.me .tradeoff p { margin: 0; }
.me .tradeoff .m { font-weight: 600; white-space: nowrap; }
.me .tradeoff b { font-variant-numeric: tabular-nums; }
.me .charts { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 16px; }
.me .charts .card h2, .me .wide h2 { font-size: 15px; margin: 0 0 4px; }
.me .wide { margin-top: 16px; }
.me .note { font-size: 11.5px; color: var(--muted); margin-top: 6px; }
.me .tipwrap { position: relative; }
.me .tip { position: absolute; z-index: 5; pointer-events: none; max-width: 320px; background: var(--dash-bg, #fff); color: var(--ink);
           border: 1px solid var(--edge); border-radius: 6px; box-shadow: 0 4px 14px rgba(0,0,0,.14); padding: 8px 10px; font-size: 12.5px; }
.me .tip h4 { margin: 0 0 4px; font-size: 13px; }
.me .tip table { border-collapse: collapse; }
.me .tip td { padding: 1px 0; vertical-align: top; }
.me .tip td:first-child { color: var(--muted); padding-right: 10px; white-space: nowrap; }
.me .tip td:last-child { font-variant-numeric: tabular-nums; }
@media (max-width: 900px) { .me .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } .me .charts { grid-template-columns: 1fr; } }
`;

function Swatch({ color }) {
  return <span className="sw" style={{ background: color }} />;
}

// A model's name with its color swatch (Model A gray, Model B blue).
function M({ m }) {
  return <span className="m"><Swatch color={m === "A" ? A_COLOR : B_COLOR} />Model {m}</span>;
}

// "Which mistake costs more?": states both kinds of mistake side by side, from
// the filtered numbers, so a reader weighs the trade-off rather than picking the
// model with the bigger headline number. Neutral: no recommendation.
function Tradeoff({ r }) {
  const pa = r.model_a_precision, pb = r.model_b_precision;
  const ma = r.model_a_missed, mb = r.model_b_missed;
  if (pa == null || pb == null || ma == null || mb == null) return null;
  const precise = Math.abs(pa - pb) < 0.0005 ? null : pa > pb ? "A" : "B"; // whose flags are right more often
  const other = precise === "A" ? "B" : "A";
  const fewerMisses = ma === mb ? null : ma < mb ? "A" : "B";
  const p = (m) => pct(m === "A" ? pa : pb);
  const miss = (m) => int(m === "A" ? ma : mb);

  let facts;
  if (!precise) {
    facts = <>Both models' flags are right about equally often (<M m="A" /> <b>{pct(pa)}</b>, <M m="B" /> <b>{pct(pb)}</b>); <M m="A" /> misses <b>{int(ma)}</b> people who are later removed and <M m="B" /> misses <b>{int(mb)}</b>.</>;
  } else if (fewerMisses === precise) {
    facts = <><M m={precise} />'s flags are right more often (<b>{p(precise)}</b> vs. <b>{p(other)}</b>) and it also misses fewer people who are later removed (<b>{miss(precise)}</b> vs. <b>{miss(other)}</b>), so for this selection there is no trade-off.</>;
  } else {
    facts = <><M m={precise} />'s flags are right more often (<b>{p(precise)}</b> vs. <b>{p(other)}</b>), but it misses <b>{miss(precise)}</b> people who are later removed; <M m={other} /> misses <b>{miss(other)}</b>.</>;
  }
  return (
    <div className="tradeoff" role="note">
      <h3>Which mistake costs more?</h3>
      <p>
        {facts}{" "}
        For a legal-aid office, a wrong flag spends time on someone who is not later removed; a missed person may
        never get a lawyer.
      </p>
    </div>
  );
}

function Kpi({ title, def, a, b, gapText, gapNote, bench, sentence }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      <p className="def">{def}</p>
      <div className="row"><span><Swatch color={A_COLOR} />Model A</span><b>{a}</b></div>
      <div className="row"><span><Swatch color={B_COLOR} />Model B</span><b>{b}</b></div>
      <div className="gap">B − A: <b>{gapText}</b> <span style={{ color: "var(--muted)" }}>{gapNote}</span></div>
      {bench && <div className="bench">{bench}</div>}
      {sentence && <p className="explain">{sentence}</p>}
    </div>
  );
}

// <VegaChart> uses Vega's built-in tooltip handler, which only writes the
// tooltip text ("Title: value" lines) into the chart container's native
// `title` attribute, and browsers rarely show a title that changes under a
// resting pointer. TipChart reads that attribute as Vega sets it, removes it
// (no double tooltip), and draws the values as a styled box: the first line
// is the heading, the rest a two-column table.
function TipChart({ children }) {
  const ref = React.useRef(null);
  const pos = React.useRef({ x: 0, y: 0 });
  const [tip, setTip] = React.useState(null); // { lines: [[title, value]], x, y }

  React.useEffect(() => {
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
        const lines = text.split("\n").map((line) => {
          const i = line.indexOf(": ");
          return i > 0 ? [line.slice(0, i), line.slice(i + 2)] : ["", line];
        });
        setTip({ lines, ...pos.current });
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
  }, []);

  const width = ref.current ? ref.current.clientWidth : 800;
  const left = tip && tip.x > width - 340 ? tip.x - 320 - 12 : tip ? tip.x + 14 : 0; // flip near the right edge
  const [head, ...rest] = tip ? tip.lines : [];
  return (
    <div className="tipwrap" ref={ref}>
      {children}
      {tip && (
        <div className="tip" style={{ left: Math.max(0, left), top: tip.y + 14 }}>
          <h4>{head[1]}</h4>
          <table><tbody>
            {rest.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}
          </tbody></table>
        </div>
      )}
    </div>
  );
}

// Grouped horizontal bars, Recall stacked above Precision, one row per criminality
// category, sorted by Model B's recall gain (the query's order). Both x axes run
// 0–100%. Faceted Vega-Lite specs can't use width: "container", so the plot width
// is passed in from the card's measured width (see useWidth).
const Y_LABEL_ROOM = 185; // y-axis labels (labelLimit 170) + gutter
const criminalitySpec = (plotWidth) => ({
  transform: [
    { fold: ["model_a_recall", "model_b_recall", "model_a_precision", "model_b_precision"], as: ["key", "value"] },
    { calculate: "datum.key === 'model_a_recall' || datum.key === 'model_a_precision' ? 'Model A' : 'Model B'", as: "model" },
    { calculate: "datum.key === 'model_a_recall' || datum.key === 'model_b_recall' ? 'Recall' : 'Precision'", as: "metric" },
    { calculate: "datum.metric === 'Recall' ? datum.recall_gap : datum.precision_gap", as: "gap" },
    { calculate: "(datum.gap >= 0 ? '+' : '−') + format(abs(datum.gap) * 100, '.1f') + ' pts'", as: "gap_label" },
    { calculate: "replace(datum.criminality, /^\\d+\\s+/, '')", as: "category" },
    // Two-line axis label: the category, then its base rate (share later removed).
    { calculate: "datum.category + '|' + format(datum.base_rate, '.0%') + ' later removed'", as: "category_label" },
  ],
  facet: {
    row: {
      field: "metric", type: "nominal", sort: ["Recall", "Precision"],
      header: { title: null, labelFontSize: 13, labelFontWeight: 600,
        labelAngle: 0, labelOrient: "top", labelAnchor: "start", labelPadding: 6,
        labelExpr: "datum.value === 'Recall' ? 'Recall — share of removed people flagged' : 'Precision — share of flags later removed'" },
    },
  },
  spec: {
    width: plotWidth,
    height: { step: 18 },
    mark: { type: "bar", cornerRadiusEnd: 4, tooltip: true },
    encoding: {
      y: { field: "category_label", type: "nominal", title: null,
        sort: { field: "recall_gap", op: "max", order: "descending" },
        axis: { labelLimit: 170, ticks: false, domain: false, labelExpr: "split(datum.value, '|')" } },
      yOffset: { field: "model", sort: ["Model A", "Model B"] },
      x: { field: "value", type: "quantitative", title: null, scale: { domain: [0, 1], zero: true, nice: false, clamp: true },
        axis: { format: ".0%", values: [0, 0.2, 0.4, 0.6, 0.8, 1], grid: true, gridOpacity: 0.4, domain: false } },
      color: { field: "model", type: "nominal", scale: MODEL_SCALE, legend: null },
      tooltip: [
        { field: "category", title: "Criminality" },
        { field: "model", title: "Model" },
        { field: "metric", title: "Metric" },
        { field: "value", title: "Value", format: ".1%" },
        { field: "gap_label", title: "B − A gap" },
        { field: "eval_count", title: "n (evaluated arrests)", format: "," },
        { field: "base_rate", title: "Share later removed (base rate)", format: ".1%" },
      ],
    },
  },
  spacing: 14,
  config: { view: { stroke: null }, axis: { labelFontSize: 12 } },
  resolve: { scale: { x: "shared" } },
});

// Tracks an element's content width so a chart can fill its card.
function useWidth() {
  const ref = React.useRef(null);
  const [w, setW] = React.useState(0);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => setW(Math.floor(el.getBoundingClientRect().width));
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function CriminalityChart({ rows }) {
  const [ref, w] = useWidth();
  const plotWidth = Math.max(140, w - Y_LABEL_ROOM);
  const spec = React.useMemo(() => criminalitySpec(plotWidth), [plotWidth]);
  return (
    <div ref={ref} style={{ width: "100%", minWidth: 0, overflow: "hidden" }}>
      {w > 0 && <TipChart><VegaChart spec={spec} data={rows} /></TipChart>}
    </div>
  );
}

// Top 10 areas by evaluation-set size, largest first. Per area: Model A vs.
// Model B recall as grouped bars (gray vs. blue) and the area's final-order
// share as a dark tick across the row. Axis 0–100%. The height is fixed per
// row because the tick layer has no yOffset, so a `step` height would conflict.
const areaSpec = (n) => ({
  width: "container",
  height: Math.max(1, n) * 36,
  transform: [
    { calculate: "replace(datum.area, ' Area of Responsibility', '')", as: "area_name" },
    { calculate: "(datum.recall_gap >= 0 ? '+' : '−') + format(abs(datum.recall_gap) * 100, '.1f') + ' pts for ' + (datum.recall_gap >= 0 ? 'Model B' : 'Model A')", as: "gap_label" },
  ],
  encoding: {
    y: { field: "area_name", type: "nominal", title: null,
      sort: { field: "eval_count", op: "max", order: "descending" },
      axis: { labelLimit: 170, ticks: false, domain: false, labelFontSize: 12 } },
    tooltip: [
      { field: "area_name", title: "Area" },
      { field: "model_a_recall", title: "Model A recall", format: ".1%" },
      { field: "model_b_recall", title: "Model B recall", format: ".1%" },
      { field: "gap_label", title: "Gap" },
      { field: "pct_final_order", title: "Already had a final order", format: ".1%" },
      { field: "eval_count", title: "n (evaluated arrests)", format: "," },
      { field: "eval_departed_count", title: "Later removed", format: "," },
    ],
  },
  layer: [
    {
      transform: [
        { fold: ["model_a_recall", "model_b_recall"], as: ["key", "recall"] },
        { calculate: "datum.key === 'model_a_recall' ? 'Model A' : 'Model B'", as: "model" },
      ],
      mark: { type: "bar", cornerRadiusEnd: 3 },
      encoding: {
        yOffset: { field: "model", sort: ["Model A", "Model B"] },
        x: { field: "recall", type: "quantitative", title: "Recall (gray = Model A, blue = Model B); dark tick = share with a final order",
          scale: { domain: [0, 1], zero: true, nice: false },
          axis: { format: ".0%", values: [0, 0.25, 0.5, 0.75, 1], grid: true, gridOpacity: 0.4, domain: false, titleFontWeight: "normal", titleColor: "#666666" } },
        color: { field: "model", type: "nominal", scale: MODEL_SCALE, legend: null },
      },
    },
    {
      mark: { type: "tick", color: "#222222", thickness: 2.5, orient: "vertical" },
      encoding: { x: { field: "pct_final_order", type: "quantitative" } },
    },
  ],
  config: { view: { stroke: null }, axis: { labelFontSize: 12 } },
});

function AreaChart({ rows }) {
  const spec = React.useMemo(() => areaSpec(rows.length), [rows.length]);
  return <TipChart><VegaChart spec={spec} data={rows} /></TipChart>;
}

function areaTitle(rows) {
  if (!rows || rows.length === 0) return "No evaluated arrests for this selection";
  const top = rows.reduce((m, x) => (x.recall_gap > m.recall_gap ? x : m), rows[0]); // largest B−A recall gap
  const low = rows.reduce((m, x) => (x.pct_final_order < m.pct_final_order ? x : m), rows[0]); // fewest final orders
  if (rows.length === 1)
    return `In ${areaName(top.area)}, Model B's recall is ${pts(top.recall_gap)} vs. Model A; ${pct(top.pct_final_order)} of arrests already have a final order`;
  if (!(top.recall_gap > 0)) return "Model B adds no recall over Model A in any of these areas";
  const tie = top === low ? `, where the fewest arrests (${pct(top.pct_final_order)}) already have a final order` : `, where ${pct(top.pct_final_order)} of arrests already have a final order`;
  return `Model B's recall gain is largest in ${areaName(top.area)} (${pts(top.recall_gap)})${tie}`;
}

// Recall by evaluation year, both models, y axis from zero.
const yearSpec = {
  width: "container",
  padding: { left: 5, top: 5, bottom: 5, right: 72 }, // room for the "Model A" / "Model B" end labels
  height: 230,
  transform: [
    { fold: ["model_a_recall", "model_b_recall"], as: ["key", "value"] },
    { calculate: "datum.key === 'model_a_recall' ? 'Model A' : 'Model B'", as: "model" },
    { calculate: "(datum.recall_gap >= 0 ? '+' : '−') + format(abs(datum.recall_gap) * 100, '.1f') + ' pts'", as: "gap_label" },
    { calculate: "utcFormat(toDate(datum.arrest_year), '%Y')", as: "year" },
  ],
  encoding: {
    x: { field: "year", type: "ordinal", title: "Arrest year", axis: { labelAngle: 0, ticks: false } },
    y: { field: "value", type: "quantitative", title: "Recall", scale: { domain: [0, 1], zero: true },
      axis: { format: ".0%", tickCount: 5, gridOpacity: 0.4, domain: false } },
    color: { field: "model", type: "nominal", scale: MODEL_SCALE, legend: null },
  },
  layer: [
    { mark: { type: "line", strokeWidth: 2 } },
    { mark: { type: "point", filled: true, size: 70, stroke: "#fff", strokeWidth: 2 },
      encoding: {
        tooltip: [
          { field: "year", title: "Arrest year" },
          { field: "model", title: "Model" },
          { field: "value", title: "Recall", format: ".1%" },
          { field: "gap_label", title: "B − A recall gap" },
          { field: "eval_count", title: "n (evaluated arrests)", format: "," },
          { field: "base_rate", title: "Base rate (removed)", format: ".1%" },
        ],
      } },
    { // direct labels at the last year
      transform: [{ window: [{ op: "rank", as: "r" }], sort: [{ field: "year", order: "descending" }], groupby: ["model"] },
                  { filter: "datum.r === 1" }],
      mark: { type: "text", align: "left", dx: 8, fontSize: 12, fontWeight: 600 },
      encoding: { text: { field: "model" }, color: { value: "#666666" } } },
  ],
  config: { view: { stroke: null }, axis: { labelFontSize: 12, titleFontSize: 12, titleColor: "#666666" } },
};

// ---- takeaway titles, built from the numbers on screen ----
function headline(r) {
  const more = -r.missed_gap; // people B catches that A misses (positive = B catches more)
  const recallSide = more >= 0
    ? `Model B catches ${int(more)} more people who are later removed`
    : `Model A catches ${int(-more)} more people who are later removed`;
  const precSide = r.precision_gap <= 0
    ? `Model A's flags are ${Math.abs(r.precision_gap * 100).toFixed(1)} pts more precise`
    : `Model B's flags are also ${(r.precision_gap * 100).toFixed(1)} pts more precise`;
  return `${recallSide}; ${precSide}.`;
}

function criminalityTitle(rows) {
  if (!rows || rows.length === 0) return "No evaluated arrests for this selection";
  const top = rows.reduce((m, r) => (r.recall_gap > m.recall_gap ? r : m), rows[0]); // largest B−A recall gap
  if (rows.length === 1) {
    return `${label(top.criminality)}: Model B recall ${pts(top.recall_gap)}, precision ${pts(top.precision_gap)} vs. Model A`;
  }
  return top.recall_gap > 0
    ? `Model B's recall edge is largest for ${label(top.criminality).toLowerCase()} (${pts(top.recall_gap)}), where Model A's precision ${top.precision_gap <= 0 ? "lead" : "gap"} is ${pts(-top.precision_gap)}`
    : `Model A matches or beats Model B's recall in every criminality group`;
}

function yearTitle(rows) {
  if (!rows || rows.length === 0) return "No evaluated arrests for this selection";
  const allB = rows.every((r) => r.recall_gap > 0);
  const widest = rows.reduce((m, r) => (r.recall_gap > m.recall_gap ? r : m), rows[0]);
  const y = String(widest.arrest_year).slice(0, 4);
  return allB
    ? `Model B has higher recall in every year, widest in ${y} (${pts(widest.recall_gap)})`
    : `Model B's recall lead is not consistent across years; widest in ${y} (${pts(widest.recall_gap)})`;
}

function yearRange(rows) {
  if (!rows || rows.length === 0) return "";
  const ys = rows.map((x) => String(x.arrest_year).slice(0, 4)).sort();
  return ys[0] === ys[ys.length - 1] ? `, ${ys[0]}` : `, ${ys[0]}–${ys[ys.length - 1]}`;
}

export default function Dashboard({ dashboard, givens }) {
  const { rows, loading, error } = useQuery({ query: "model_eval", givens });
  const r = rows && rows[0];

  return (
    <div className="me">
      <style>{css}</style>
      <h1>{dashboard?.title || "Model A vs. Model B"}</h1>
      <p className="sub">
        Model A flags people who already have a <b>final order of removal</b>. Model B flags a final order <b>or</b> a
        custodial arrest (picked up from a jail or prison). "Removed" = later departed or was removed from the U.S.
        Evaluation set only: arrests before 2026 with a known final-order value.
      </p>

      <Controls>
        <Given name="AREA" />
        <Given name="COUNTRIES" />
        <Given name="CRIMINALITY" />
        <Given name="AGE_GROUP" />
      </Controls>

      {error && <p className="sub">Couldn't load: {String(error.message || error)}</p>}
      {loading && !r && <p className="sub">Loading…</p>}

      {r && (
        <>
          <p className="lede" style={{ marginTop: 14 }}><b>{r.eval_count > 0 ? headline(r) : "No evaluated arrests match these filters."}</b></p>
          <div className="legend">
            <span><Swatch color={A_COLOR} />Model A — final order</span>
            <span><Swatch color={B_COLOR} />Model B — final order or custodial arrest</span>
          </div>

          {r.eval_count > 0 && <Tradeoff r={r} />}

          <div className="kpis">
            <Kpi
              sentence={r.eval_count > 0 ? explain.precision(r) : null}
              title="Precision"
              def="Of the people a model flags, the share later removed."
              a={pct(r.model_a_precision)} b={pct(r.model_b_precision)}
              gapText={pts(r.precision_gap)}
              gapNote={r.precision_gap <= 0 ? "(A's flags more reliable)" : "(B's flags more reliable)"}
              bench={`Benchmark: flagging at random would be ${pct(r.base_rate)} precise (base rate).`}
            />
            <Kpi
              sentence={r.eval_count > 0 ? explain.recall(r) : null}
              title="Recall"
              def="Of everyone later removed, the share the model flagged."
              a={pct(r.model_a_recall)} b={pct(r.model_b_recall)}
              gapText={pts(r.recall_gap)}
              gapNote={r.recall_gap >= 0 ? "(B reaches more)" : "(A reaches more)"}
            />
            <Kpi
              sentence={r.eval_count > 0 ? explain.f1(r) : null}
              title="F1 score"
              def="Balance of precision and recall (0–1, higher is better)."
              a={f1(r.model_a_f1)} b={f1(r.model_b_f1)}
              gapText={signedF1(r.f1_gap)}
              gapNote={r.f1_gap >= 0 ? "(B slightly better overall)" : "(A slightly better overall)"}
            />
            <Kpi
              sentence={r.eval_count > 0 ? explain.missed(r) : null}
              title="Removed but not flagged"
              def="People later removed whom the model missed (fewer is better)."
              a={int(r.model_a_missed)} b={int(r.model_b_missed)}
              gapText={signedInt(r.missed_gap)}
              gapNote={r.missed_gap <= 0 ? "people (B misses fewer)" : "people (A misses fewer)"}
            />
            <div className="card">
              <h3>Benchmark</h3>
              <p className="def">What every number on this page is measured against.</p>
              <div className="row"><span>Evaluated arrests (n)</span><b>{int(r.eval_count)}</b></div>
              <div className="row"><span>Base rate removed</span><b>{pct(r.base_rate)}</b></div>
              <div className="bench">A model only helps if its precision beats {pct(r.base_rate)}.</div>
              {r.eval_count > 0 && <p className="explain">{explain.base(r)}</p>}
            </div>
          </div>

          <div className="charts">
            <div className="card">
              <h2>{criminalityTitle(r.by_criminality)}</h2>
              <p className="def">Recall (top) and precision (bottom) by ICE criminality category, sorted by Model B's recall gain. Under each category: its base rate, the share of those arrests later removed. Both axes run 0–100%. Hover for the B − A gap and n.</p>
              <CriminalityChart rows={r.by_criminality || []} />
            </div>
            <div className="card">
              <h2>{yearTitle(r.recall_by_year)}</h2>
              <p className="def">Recall by arrest year{yearRange(r.recall_by_year)} (the evaluation years). Hover a point for the B − A gap and n.</p>
              <TipChart><VegaChart spec={yearSpec} data={r.recall_by_year || []} /></TipChart>
            </div>
          </div>

          <div className="card wide">
            <h2>{areaTitle(r.top_areas_eval)}</h2>
            <p className="def">
              The 10 areas of responsibility with the most evaluated arrests, largest first. Bars: recall, Model A (gray)
              vs. Model B (blue). Dark tick: share of the area's arrests where the person already had a final order, which
              is exactly what Model A flags. Hover for both recalls, the gap and n.
            </p>
            <AreaChart rows={r.top_areas_eval || []} />
          </div>
        </>
      )}
    </div>
  );
}
