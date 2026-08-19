# Flight Delay & On-Time Performance Dashboard

A two-page Power BI report analyzing flight status — on-time, delayed, and
cancelled — across airlines, airports, days, and months.

## What's in the model

Four tables:

- **flights** — the fact table, plus the DAX measures below
- **airlines** — `AIRLINE`
- **airports** — `CITY`
- **cancellation_codes** — `CANCELLATION_DESCRIPTION`

## Measures

- `Total flights`
- `Delayed flights` / `% Delayed`
- `Cancelled flights` / `% Cancelled`
- `% On-Time`

## Visuals

Spread across two pages ("Flight Status" + a breakdown page):

- KPI cards for total/delayed/cancelled flights and their rates
- Line charts — trends by `DAY_OF_WEEK` and `MONTH`
- Clustered bar/column charts — performance by airline and airport city
- Donut chart — cancellation reasons (`cancellation_codes`)
- 100% stacked bar chart — status mix by category

## Open it

Download `flight-delay-dashboard.pbix` and open in [Power BI Desktop](https://www.microsoft.com/en-us/power-platform/products/power-bi/desktop) (free).
