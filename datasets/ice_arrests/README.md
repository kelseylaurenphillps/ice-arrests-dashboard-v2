# ICE Arrests Dashboard

An interactive dashboard of U.S. Immigration and Customs Enforcement (ICE) arrests, built with Malloy and malloyyo.

## The dataset
- **Name:** ICE arrests (latest release)
- **Source:** Deportation Data Project, UC Berkeley Law: https://deportationdata.org/data.html
- **My hosted copy:** https://huggingface.co/datasets/kelseyphillipss/arrests-latest
- **One row = one ICE administrative arrest of one person.** The model removes rows flagged as duplicates (`duplicate_drop_row = true`).

## Where the data lives: Option B
I chose Option B: the dashboard queries the Parquet file at its public Hugging Face URL. The dataset has about 896,000 rows, and the file is 36.4 MB, which is too big to download in full every time the page opens. It was also already public on Hugging Face from the Cloud Data assignment. With Option B, DuckDB in the browser reads only the columns and row groups each query needs. The trade-off is that each filter change waits on the network.

## Questions and menus
The dashboard answers three questions:
1. How have ICE arrests changed month by month? (line chart)
2. Which countries of citizenship are most common among people arrested? (bar chart)
3. Which ICE areas of responsibility make the most arrests? (bar chart)

| Menu | Type | Question it helps answer |
|---|---|---|
| Arrest date | Date range | Q1: zoom in on a time period to see how arrests changed |
| Country of citizenship | Multi-select | Q2: compare several countries side by side |
| Area of responsibility | Dropdown | Q3: focus on one region and see its trend and countries |
| Arrest method | Dropdown | All three: see whether the patterns differ for at-large and custodial arrests |

Each menu's options come from a `suggest` query, and the country and area lists narrow based on the other menus.

KPI tiles: total arrests, % with a final removal order, % who departed, and average age.

## Model Evaluation dashboard
`dashboards/model_eval.malloy` (with `model_eval.jsx`) compares two rules a legal-aid organization could use to decide which arrested people to prioritize:

- **Model A:** flag the arrest if the person already has a final order of removal.
- **Model B:** flag the arrest if the person has a final order **or** was a custodial arrest.

It only counts the evaluation set: arrests before 2026 with a known final-order value. KPI cards show precision, recall, F1 and missed removals for each model, plus the B-minus-A gap, each with a plain-English sentence underneath. A short "Which mistake costs more?" note explains the trade-off between the two models. Charts break recall down by criminality and by the top 10 areas of responsibility. Menus: area, countries, criminality and age group.

## Recall by criminality: three chart versions
The same chart, Model A vs. Model B recall by criminality, is built three ways from one shared Malloy query. This lets you compare the charting tools side by side:

| Dashboard | Files | Charting tool |
|---|---|---|
| Recall by criminality: Vega-Lite | `dashboards/eval_vega.malloy`, `eval_vega.jsx` | Vega-Lite spec |
| Recall by criminality: React | `dashboards/eval_react.malloy`, `eval_react.jsx` | Hand-built React (HTML/CSS bars) |
| Recall by criminality: Plotly | `dashboards/eval_plotly.malloy`, `eval_plotly.jsx` | Plotly.js |

All three have the area, countries and criminality menus, grouped bars on a 0–100% axis, a takeaway title that follows the filters, and a comparison tooltip. Every number is computed in Malloy, and the components only format and draw it.

## Checking the numbers
With no filters, the dashboard's Arrests tile shows 886,369. That matches `run: arrests -> { aggregate: arrest_count }` in my notebook.

## One thing the AI got wrong
The AI wrote an `index.malloy` with no `##"` description. `malloyyo lint` caught it with a warning that the model had no description, so tools that list sources would show nothing about the dataset. I added a one-line `##"` description and lint passed.
