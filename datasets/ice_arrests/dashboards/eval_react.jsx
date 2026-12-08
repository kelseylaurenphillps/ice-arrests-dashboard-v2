import React, { useState } from "react";
import { Controls, Given, useQuery } from "@malloyyo/dashboard";

// Recall by criminality, Model A vs. Model B, drawn with plain React + useQuery.
// Every number comes from the Malloy query (eval_react.malloy); this file only
// formats values into text and draws them.

const A_COLOR = "#8a8a8a"; // Model A: neutral gray
const B_COLOR = "#257de0"; // Model B: the one accent
const TICKS = [0, 0.25, 0.5, 0.75, 1];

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

const css = `
.ev { --edge: var(--dash-border, #e4e6eb); --surface: var(--dash-panel-bg, #fff);
      --ink: var(--dash-fg, #191919); --muted: var(--dash-muted, #666);
      max-width: 980px; margin: 0 auto; padding: 20px 24px 40px; color: var(--ink); }
.ev .kicker { font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; margin: 0 0 4px; }
.ev h1 { font-size: 21px; line-height: 1.3; margin: 0 0 6px; }
.ev .sub { font-size: 13px; color: var(--muted); margin: 0 0 14px; }
.ev .card { position: relative; border: 1px solid var(--edge); background: var(--surface); border-radius: var(--dash-radius, 8px); padding: 14px 16px; margin-top: 14px; }
.ev .legend { display: flex; gap: 16px; flex-wrap: wrap; font-size: 13px; color: var(--muted); margin-bottom: 12px; }
.ev .sw { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
.ev .chart { display: grid; grid-template-columns: 200px minmax(0, 1fr); column-gap: 12px; }
.ev .cat { font-size: 13px; display: flex; align-items: center; justify-content: flex-end; text-align: right; padding: 6px 0; }
.ev .plot { position: relative; padding: 6px 48px 6px 0; }
.ev .grid { position: absolute; inset: 0 48px 0 0; pointer-events: none; }
.ev .grid i { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--edge); }
.ev .group { position: relative; display: flex; flex-direction: column; gap: 3px; cursor: default; }
.ev .rect { position: relative; height: 18px; border-radius: 0 3px 3px 0; min-width: 1px; }
.ev .val { position: absolute; left: calc(100% + 4px); top: 0; line-height: 18px; font-size: 11.5px; color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.ev .group:hover .rect { filter: brightness(0.92); }
.ev .axis { display: grid; grid-template-columns: 200px minmax(0, 1fr); column-gap: 12px; margin-top: 2px; }
.ev .ticks { position: relative; height: 18px; margin-right: 48px; font-size: 11.5px; color: var(--muted); }
.ev .ticks span { position: absolute; transform: translateX(-50%); }
.ev .axtitle { grid-column: 2; font-size: 12px; color: var(--muted); text-align: center; margin: 4px 48px 0 0; }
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

function Tooltip({ row }) {
  return (
    <>
      <h4>{label(row.criminality)}</h4>
      <table><tbody>
        <tr><td>Model A recall</td><td>{pct(row.model_a_recall)}</td></tr>
        <tr><td>Model B recall</td><td>{pct(row.model_b_recall)}</td></tr>
        <tr><td>Gap</td><td>{gapText(row.recall_gain)}</td></tr>
        <tr><td>n</td><td>{int(row.eval_departed_count)} people removed</td></tr>
      </tbody></table>
    </>
  );
}

function Bars({ rows }) {
  const [hover, setHover] = useState(null); // { row, x, y } relative to the card

  const onMove = (row) => (e) => {
    const card = e.currentTarget.closest(".card").getBoundingClientRect();
    setHover({ row, x: e.clientX - card.left + 14, y: e.clientY - card.top + 14 });
  };

  return (
    <>
      <div className="chart">
        {rows.map((r) => (
          <React.Fragment key={r.criminality ?? "null"}>
            <div className="cat">{label(r.criminality)}</div>
            <div className="plot">
              <div className="grid">{TICKS.map((t) => <i key={t} style={{ left: `${t * 100}%` }} />)}</div>
              <div className="group" onMouseMove={onMove(r)} onMouseLeave={() => setHover(null)}
                   aria-label={`${label(r.criminality)}: Model A ${pct(r.model_a_recall)}, Model B ${pct(r.model_b_recall)}`}>
                {[["model_a_recall", A_COLOR], ["model_b_recall", B_COLOR]].map(([k, c]) => (
                  <div key={k} className="rect" style={{ width: `${Math.max(0, Math.min(1, r[k] || 0)) * 100}%`, background: c }}>
                    <span className="val">{pct(r[k])}</span>
                  </div>
                ))}
              </div>
            </div>
          </React.Fragment>
        ))}
      </div>
      <div className="axis">
        <div />
        <div className="ticks">{TICKS.map((t) => <span key={t} style={{ left: `${t * 100}%` }}>{t * 100}%</span>)}</div>
        <div className="axtitle">Recall (share of people later removed that the model flagged)</div>
      </div>
      {hover && (
        <div className="tip" style={{ left: hover.x, top: hover.y }}>
          <Tooltip row={hover.row} />
        </div>
      )}
    </>
  );
}

export default function Dashboard({ givens }) {
  const { rows: raw, loading, error } = useQuery({ query: "recall_by_criminality", givens });
  const rows = raw || [];

  return (
    <div className="ev">
      <style>{css}</style>
      <p className="kicker">Recall by criminality · React</p>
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
          <Bars rows={rows} />
        ) : (
          !loading && <p className="note">No rows for these filters.</p>
        )}
        <p className="note">Categories sorted by Model B's recall gain over Model A. Hover a bar for details.</p>
      </div>
    </div>
  );
}
