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
.me .charts { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 16px; }
.me .charts .card h2 { font-size: 15px; margin: 0 0 4px; }
.me .note { font-size: 11.5px; color: var(--muted); margin-top: 6px; }
@media (max-width: 900px) { .me .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } .me .charts { grid-template-columns: 1fr; } }
`;

function Swatch({ color }) {
  return <span className="sw" style={{ background: color }} />;
}

function Kpi({ title, def, a, b, gapText, gapNote, bench }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      <p className="def">{def}</p>
      <div className="row"><span><Swatch color={A_COLOR} />Model A</span><b>{a}</b></div>
      <div className="row"><span><Swatch color={B_COLOR} />Model B</span><b>{b}</b></div>
      <div className="gap">B − A: <b>{gapText}</b> <span style={{ color: "var(--muted)" }}>{gapNote}</span></div>
      {bench && <div className="bench">{bench}</div>}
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
      y: { field: "category", type: "nominal", title: null,
        sort: { field: "recall_gap", op: "max", order: "descending" },
        axis: { labelLimit: 170, ticks: false, domain: false } },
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
        { field: "base_rate", title: "Base rate (removed)", format: ".1%" },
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
      {w > 0 && <VegaChart spec={spec} data={rows} />}
    </div>
  );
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

          <div className="kpis">
            <Kpi
              title="Precision"
              def="Of the people a model flags, the share later removed."
              a={pct(r.model_a_precision)} b={pct(r.model_b_precision)}
              gapText={pts(r.precision_gap)}
              gapNote={r.precision_gap <= 0 ? "(A's flags more reliable)" : "(B's flags more reliable)"}
              bench={`Benchmark: flagging at random would be ${pct(r.base_rate)} precise (base rate).`}
            />
            <Kpi
              title="Recall"
              def="Of everyone later removed, the share the model flagged."
              a={pct(r.model_a_recall)} b={pct(r.model_b_recall)}
              gapText={pts(r.recall_gap)}
              gapNote={r.recall_gap >= 0 ? "(B reaches more)" : "(A reaches more)"}
            />
            <Kpi
              title="F1 score"
              def="Balance of precision and recall (0–1, higher is better)."
              a={f1(r.model_a_f1)} b={f1(r.model_b_f1)}
              gapText={signedF1(r.f1_gap)}
              gapNote={r.f1_gap >= 0 ? "(B slightly better overall)" : "(A slightly better overall)"}
            />
            <Kpi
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
            </div>
          </div>

          <div className="charts">
            <div className="card">
              <h2>{criminalityTitle(r.by_criminality)}</h2>
              <p className="def">Recall (top) and precision (bottom) by ICE criminality category, sorted by Model B's recall gain. Both axes run 0–100%. Hover for the B − A gap and n.</p>
              <CriminalityChart rows={r.by_criminality || []} />
            </div>
            <div className="card">
              <h2>{yearTitle(r.recall_by_year)}</h2>
              <p className="def">Recall by arrest year{yearRange(r.recall_by_year)} (the evaluation years). Hover a point for the B − A gap and n.</p>
              <VegaChart spec={yearSpec} data={r.recall_by_year || []} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
