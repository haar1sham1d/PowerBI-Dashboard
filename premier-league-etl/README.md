# Premier League ETL + Dashboard

A tiny, free, end-to-end project: pull real Premier League results, run them
through a simple ETL pipeline, and load the result into Power BI or Tableau.

No API key, no paid data, no cloud infra — just Python + a public GitHub
dataset.

## Data source

[openfootball/football.json](https://github.com/openfootball/football.json) —
a free, open, no-signup dataset of match results for every major football
league, updated season by season. This pipeline pulls the English Premier
League file for each season (`en.1.json`).

## The pipeline

```
extract.py            transform.py                  load.py
GitHub JSON  ───────▶  clean + reshape  ───────▶  CSV + SQLite
(per season)            with pandas               data/processed/
```

| Step | File | What it does |
|---|---|---|
| Extract | `etl/extract.py` | Downloads each season's raw match JSON to `data/raw/` |
| Transform | `etl/transform.py` | Cleans team names, computes results/points, builds the three output tables |
| Load | `etl/load.py` | Writes `data/processed/*.csv` and `data/processed/premier_league.db` (SQLite) |

Run the whole thing with one command:

```bash
cd premier-league-etl
pip install -r requirements.txt
python run_etl.py
```

Options:

```bash
python run_etl.py --seasons 2023-24 2024-25   # only specific seasons
python run_etl.py --force                     # re-download instead of using the cache
```

The repo already ships with generated output in `data/processed/` (seasons
2022-23 through 2025-26) so you can skip straight to the dashboard step
below if you just want to see it work.

## Output tables

**`matches.csv`** — one row per fixture
`season, matchday, date, home_team, away_team, home_goals, away_goals, status, result, home_points, away_points, total_goals`

**`standings.csv`** — final league table per season
`season, position, team, played, won, drawn, lost, goals_for, goals_against, goal_diff, points`

**`standings_by_matchday.csv`** — running table after every matchday (drives the "form over the season" trend line)
`season, matchday, team, played, cum_points, cum_goal_diff, position`

## Building the dashboard

### Option A — Power BI Desktop

1. **Get Data ▸ Text/CSV**, load all three CSVs from `data/processed/`
   (or **Get Data ▸ SQLite database** and point at `premier_league.db` for
   all three tables in one connection).
2. In **Model view**, no relationships are strictly required (each table
   already carries `season`/`team`), but for slicing across tables create:
   - `standings[season, team]` ↔ `matches[season, home_team]` (or build a
     separate `teams` dimension if you want fully clean star-schema — not
     required for this dataset's size).
3. Add these DAX measures (Modeling ▸ New Measure):

   ```DAX
   Total Goals   = SUM(matches[total_goals])
   Matches Played = COUNTROWS(matches)
   Win % = DIVIDE(SUM(standings[won]), SUM(standings[played]))
   Avg Goals per Match = DIVIDE([Total Goals], [Matches Played])
   ```
4. Suggested visuals:
   - **Matrix**: `standings` table sorted by `position` — the league table (add conditional formatting: green top 4, red bottom 3).
   - **Line chart**: `standings_by_matchday` — `matchday` on X, `cum_points` on Y, one line per `team` (filter to a few teams via slicer, or highlight the champion).
   - **Clustered bar chart**: `standings` — `team` vs `goals_for` and `goals_against`.
   - **Card visuals**: total goals, total matches, avg goals/match (from measures above).
   - **Slicer**: `season` — so the whole page filters to one season at a time.

### Option B — Tableau

1. **Connect ▸ Text File**, open `matches.csv`, `standings.csv`, and
   `standings_by_matchday.csv` (Tableau will let you union/relate them on
   `season` + `team`).
2. Suggested worksheets:
   - **League table**: `standings` — Text table, rows = `team` sorted by
     `position`, columns = `played, won, drawn, lost, goal_diff, points`.
   - **Points race**: `standings_by_matchday` — line chart, `matchday` on
     columns, `cum_points` on rows, color = `team`.
   - **Goals for vs against**: `standings` — bar-in-bar or dual-axis bar,
     `team` on rows, `goals_for`/`goals_against` on columns.
   - **Season filter**: drag `season` to Filters on every sheet, then
     combine into one Dashboard with a shared filter action.
3. Combine the worksheets into a **Dashboard** (Dashboard ▸ New Dashboard),
   arrange the league table + points race + goals chart, add the season
   filter as a dashboard-wide control.

### Option C — instant look, no software install

An interactive HTML version of this dashboard (same data, same charts) is
included so you can see/present it immediately without opening Power BI or
Tableau — see `dashboard/premier_league_dashboard.html`, or the published
link shared alongside this project.

## Project layout

```
premier-league-etl/
├── run_etl.py                  # one-command pipeline runner
├── requirements.txt
├── etl/
│   ├── extract.py
│   ├── transform.py
│   └── load.py
├── data/
│   ├── raw/                    # downloaded season JSON (cached)
│   └── processed/              # matches.csv, standings.csv, standings_by_matchday.csv, premier_league.db
└── dashboard/
    └── premier_league_dashboard.html
```
