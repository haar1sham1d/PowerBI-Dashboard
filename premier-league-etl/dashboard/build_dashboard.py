#!/usr/bin/env python3
"""
Builds the standalone HTML dashboard from data/processed/*.csv.

    python dashboard/build_dashboard.py

Reads the ETL output (matches.csv, standings.csv, standings_by_matchday.csv),
computes the small set of summary numbers the dashboard needs, and injects
them as embedded JSON into template.html to produce the self-contained
premier_league_dashboard.html — no server, no build step, no external
libraries. Re-run this any time you re-run the ETL pipeline (e.g. after
adding a new season) to refresh the dashboard.
"""

import json
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent
PROCESSED = HERE.parent / "data" / "processed"


def build_data_blob():
    standings = pd.read_csv(PROCESSED / "standings.csv")
    sbm = pd.read_csv(PROCESSED / "standings_by_matchday.csv")
    matches = pd.read_csv(PROCESSED / "matches.csv")

    seasons = sorted(standings["season"].unique())
    out = {"seasons": seasons, "standings": {}, "progression": {}, "kpis": {}}

    for season in seasons:
        st = standings[standings.season == season].sort_values("position")
        out["standings"][season] = st.drop(columns="season").to_dict("records")

        m = matches[matches.season == season]
        total_goals = int(m["total_goals"].sum())
        played = int(len(m))
        biggest = m.loc[m["total_goals"].idxmax()]

        out["kpis"][season] = {
            "champion": st.iloc[0]["team"],
            "championPoints": int(st.iloc[0]["points"]),
            "totalGoals": total_goals,
            "matchesPlayed": played,
            "avgGoals": round(total_goals / played, 2) if played else 0,
            "biggestScoreline": (
                f"{biggest['home_team']} {int(biggest['home_goals'])}-"
                f"{int(biggest['away_goals'])} {biggest['away_team']}"
            ),
        }

        prog = {}
        sub = sbm[sbm.season == season]
        for team, g in sub.groupby("team"):
            prog[team] = g.sort_values("matchday")[["matchday", "cum_points"]].values.tolist()
        out["progression"][season] = prog

    return out


def build():
    data = build_data_blob()
    template = (HERE / "template.html").read_text()
    out_html = template.replace("/*__DATA__*/", json.dumps(data, separators=(",", ":")))

    out_path = HERE / "premier_league_dashboard.html"
    out_path.write_text(out_html)
    print(f"Built {out_path.relative_to(HERE.parent.parent)} ({len(out_html):,} bytes, "
          f"{len(data['seasons'])} season(s))")


if __name__ == "__main__":
    build()
