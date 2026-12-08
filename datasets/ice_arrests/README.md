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

## Checking the numbers
With no filters, the dashboard's Arrests tile shows 886,369. That matches `run: arrests -> { aggregate: arrest_count }` in my notebook.

## One thing the AI got wrong
The AI wrote an `index.malloy` with no `##"` description. `malloyyo lint` caught it with a warning that the model had no description, so tools that list sources would show nothing about the dataset. I added a one-line `##"` description and lint passed.
