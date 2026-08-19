"""
Load step
---------
Writes the cleaned tables to data/processed/ in two formats:

  * CSV            -- the universal option. Power BI (Get Data > Text/CSV),
                       Tableau (Connect > Text File) and Excel all open
                       these with zero setup or drivers.
  * SQLite (.db)    -- one file with all three tables, for anyone who'd
                       rather connect Power BI/Tableau's native SQLite
                       connector, or query the data with plain SQL.
"""

import sqlite3
from pathlib import Path

import pandas as pd

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
PROCESSED_DIR = DATA_DIR / "processed"
DB_PATH = PROCESSED_DIR / "premier_league.db"

TABLES = {
    "matches": "matches.csv",
    "standings": "standings.csv",
    "standings_by_matchday": "standings_by_matchday.csv",
}


def load(matches: pd.DataFrame, standings: pd.DataFrame, standings_by_matchday: pd.DataFrame):
    print("LOAD: writing CSV + SQLite outputs to data/processed/")
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

    frames = {
        "matches": matches,
        "standings": standings,
        "standings_by_matchday": standings_by_matchday,
    }

    for name, df in frames.items():
        out_path = PROCESSED_DIR / TABLES[name]
        df.to_csv(out_path, index=False)
        print(f"  csv    -> {out_path.relative_to(DATA_DIR.parent)}  ({len(df)} rows)")

    with sqlite3.connect(DB_PATH) as conn:
        for name, df in frames.items():
            df.to_sql(name, conn, if_exists="replace", index=False)
    print(f"  sqlite -> {DB_PATH.relative_to(DATA_DIR.parent)}  (tables: {', '.join(frames)})")


if __name__ == "__main__":
    # Convenience: `python load.py` runs the full pipeline end to end.
    from extract import extract
    from transform import transform

    extract()
    m, s, sbm = transform()
    load(m, s, sbm)
