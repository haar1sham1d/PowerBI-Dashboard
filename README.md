# Data Analytics Portfolio

A collection of data projects — Power BI dashboards and a Python ETL
pipeline — showing data modeling, DAX, and end-to-end pipeline work.

## Projects

| Project | What it shows | Stack |
|---|---|---|
| [`premier-league-etl/`](premier-league-etl/) | A free, from-scratch ETL pipeline (extract → transform → load) turning real Premier League results into clean CSV/SQLite data, with build instructions for a Power BI or Tableau dashboard and a ready-to-view interactive HTML version. | Python, pandas, SQLite, Power BI / Tableau |
| [`retail-sales-dashboard/`](retail-sales-dashboard/) | A Power BI report analyzing orders and profitability — KPI cards, a sales map, and category/payment-mode breakdowns, backed by DAX measures. | Power BI, DAX |
| [`flight-delay-dashboard/`](flight-delay-dashboard/) | A two-page Power BI report on flight on-time performance — delay/cancellation rates by airline, airport, day, and month. | Power BI, DAX |
| [`movie-draft-app/`](movie-draft-app/) | A real-time "Top 5" movie draft game for up to 5 friends — snake-order picks across 5 genre categories, backed by a 150-title database curated from IMDb's top-rated films. A side project outside the data-viz theme above, included here as a full-stack sample. | Next.js, TypeScript, Supabase (Postgres + Realtime) |

## Opening the `.pbix` files

Download the file and open it in [Power BI Desktop](https://www.microsoft.com/en-us/power-platform/products/power-bi/desktop) (free). Each project folder has its own README with the data model, measures, and visuals used.
