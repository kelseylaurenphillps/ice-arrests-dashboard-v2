# Decision Brief & Reflection: ICE Arrests Model Evaluation

**Kelsey Phillips** · Live dashboard: https://kelseylaurenphillps.github.io/ice-arrests-dashboard-v2/

## Part 1: Executive Decision Brief

### Business Context & Analytical Models Compared
This dashboard helps an immigration legal-aid organization decide which newly arrested people to prioritize for legal representation. It compares two simple, transparent rules that predict whether a person arrested by ICE will later be removed from the U.S.:

- **Model A (baseline):** flag the arrest if the person already has a final order of removal.
- **Model B (challenger):** flag the arrest if the person has a final order **or** was a custodial arrest (picked up from a jail or prison).

Data: Deportation Data Project ICE arrest records (886,369 arrests, duplicates removed).

### Performance Metrics Chosen & Why
I compare the models with **precision** (of the people a model flags, the share later removed), **recall** (of everyone later removed, the share the model flagged), **F1**, **lift** over the base rate, and **missed removals** (people removed but never flagged). All are Malloy measures in `arrests.malloy`. They only count an evaluation set: arrests before 2026 with a known final-order value (612,031 arrests). Recent arrests are left out because many of those people have not had time to be removed yet; in 2026, only 60.9% had departed, compared with 82.0% in 2025.

I rejected judging the models by precision alone. For a legal-aid office, the costly mistake is missing someone who is later removed and never gets a lawyer. Missed removals turn recall into a number of people. I also rejected the overall departure rate (64.9%) as the benchmark, because it counts recent arrests as "not removed" and makes every model look worse.

### Model Evaluation Results
Against a base rate of 68.1%, both models beat random flagging. Model A is more precise (88.5% vs. 82.9%), but Model B has higher recall (88.1% vs. 80.5%) and a slightly better F1 (0.854 vs. 0.843). Model A misses **81,299** people who were later removed; Model B misses **49,797**, which is **31,502 fewer**.

Model B wins most clearly for people with **pending criminal charges**: recall rises from 75.9% to 91.7%. It is essentially a tie for **convicted criminals** (F1 0.940 vs. 0.938). Model B still struggles in some places. In the **Houston** area, Model A has the better F1 (0.896 vs. 0.889), and both models do worst on **other immigration violators** (F1 about 0.65). Recall also dropped for both models in 2025, possibly because more people were removed without a final order on record.

### Strategic Business Recommendation
I recommend that the legal-aid organization **use Model B** to prioritize clients. Expected impact: about 31,500 more people who were later removed would have been flagged for help over 2022–2025. The trade-off is workload: Model B flags 63,705 more arrests than Model A, and about half of those extra flags are people who were not removed. In areas like Houston, where Model A scores better, it could keep Model A. After rollout, I would monitor **missed removals and recall by month**, because the 2025 drop shows the rules can drift as enforcement changes.

## Part 2: Technical & Design Reflection

### Before and after the semantic model
My old model had general measures like `pct_departed`, but nothing that defined how to evaluate a prediction. I added an evaluation-set rule (`in_eval`), the two model flags, 18 performance measures, four `#(agent)` rules, and access modifiers that hide the raw columns. When I asked Claude Code three plain-English questions, it used my measures every time, and on its own it explained the difference between `pct_departed` and `base_rate` using my `#(agent)` rule. With only `model_before.malloy`, the question "when someone has a final order, how often are they removed?" returned **87.2%**, because it counted 2026 arrests. The new model returns **88.5%**. The AI only explained the gap because it had already seen my new model in the same session; the old model alone gave no warning.

### Vega-Lite vs. React vs. Plotly

| | Vega-Lite | React | Plotly |
|---|---|---|---|
| How long to get right? | One fix: the bars drew but no tooltip appeared at first | Worked smoothly | Worked smoothly; Claude Code installed the Plotly package automatically |
| How does it look? | Clean, values on the bars | Almost identical, since every pixel is hand-built | Same bars, plainer hover box |
| How good is the mouse-over? | Polished two-column box | Styled box, full control | Plain text box that covers a value label |
| What would make me choose it? | Standard charts, quickly | Custom KPI cards | Zoom, pan or maps |

My main dashboard mixes layers: React-style KPI cards with Vega-Lite charts. I tried two tooltip designs. "Comparison" (both recalls, the gap and n) is better for reading the numbers, while "People" (how many more people Model B reaches) works better for emotional impact. I kept Comparison because the chart's headline already states the people number.

### Dashboard design & A/B feedback
I tested with my dad, who cares deeply about the rise in ICE arrests, and a classmate and teammate with a personal stake in immigration policy. I skipped the 5-second test. Both found the dashboard clean and neat and preferred the Comparison tooltip. My dad found the percentages confusing at first, so I added a plain-English line under each number ("88.5% = about 9 in 10"). He also wanted to compare areas and see age, so I added an areas chart and an age group menu (family status is not in the data). My classmate asked how different convicted criminals and other violators are, so the criminality chart now shows each group's removal rate (87% vs. 43%).

The most useful result: both people picked **Model A "because the numbers were bigger,"** without weighing which mistake costs more. I added a "Which mistake costs more?" note above the numbers. On my own, using Chapter 24, I made every headline and chart title calculate from the current filters, so they stay true when someone filters by area.

I also had to work around a Windows Smart App Control block on DuckDB's internet add-on, and lint caught three missing menu queries in my model.
