"""
Transform step
--------------
Turns the raw per-season JSON files into three clean, flat tables that are
easy to drop straight into Power BI, Tableau, Excel, or anything else:

  matches.csv               one row per fixture
  standings.csv              final league table, one row per team/season
  standings_by_matchday.csv  running league table after every matchday
                              (this is what powers the "form over the
                              season" trend chart in the dashboard)
"""

import json
import re
from pathlib import Path

import pandas as pd

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
RAW_DIR = DATA_DIR / "raw"

# Friendlier team names for charts/axis labels than the raw "Manchester
# United FC" style names used in the source data.
SHORT_NAMES = {
    "Manchester United FC": "Man United",
    "Manchester City FC": "Man City",
    "Tottenham Hotspur FC": "Tottenham",
    "Wolverhampton Wanderers FC": "Wolves",
    "Brighton & Hove Albion FC": "Brighton",
    "West Ham United FC": "West Ham",
    "Newcastle United FC": "Newcastle",
    "Leeds United FC": "Leeds",
    "Nottingham Forest FC": "Nott'm Forest",
    "AFC Bournemouth": "Bournemouth",
    "Sheffield United FC": "Sheffield Utd",
}


def _short_name(team: str) -> str:
    if team in SHORT_NAMES:
        return SHORT_NAMES[team]
    return re.sub(r"\s*(FC|AFC)$", "", team).strip()


def _matchday_number(round_label: str) -> int:
    match = re.search(r"\d+", round_label or "")
    return int(match.group()) if match else 0


def load_raw_matches() -> pd.DataFrame:
    """Read every data/raw/<season>.json file into one long DataFrame."""
    rows = []
    for path in sorted(RAW_DIR.glob("*.json")):
        season = path.stem
        payload = json.loads(path.read_text())
        for m in payload.get("matches", []):
            # The source data has two score shapes in the wild:
            #   {"score": {"ft": [h, a], "ht": [h, a]}}   -- most seasons
            #   {"score": [h, a]}                          -- some fixtures
            raw_score = m.get("score")
            if isinstance(raw_score, dict):
                score = raw_score.get("ft")
            elif isinstance(raw_score, list):
                score = raw_score
            else:
                score = None
            played = score is not None
            rows.append(
                {
                    "season": season,
                    "matchday": _matchday_number(m.get("round")),
                    "date": m.get("date"),
                    "home_team": _short_name(m["team1"]),
                    "away_team": _short_name(m["team2"]),
                    "home_goals": score[0] if played else None,
                    "away_goals": score[1] if played else None,
                    "status": "Played" if played else "Scheduled",
                }
            )
    if not rows:
        raise FileNotFoundError(
            f"No raw season files found in {RAW_DIR}. Run extract.py first."
        )
    return pd.DataFrame(rows)


def build_matches(raw: pd.DataFrame) -> pd.DataFrame:
    """Clean fixture-level table: one row per match with result + points."""
    df = raw.copy()
    df["date"] = pd.to_datetime(df["date"])

    def result(row):
        if row["status"] != "Played":
            return None
        if row["home_goals"] > row["away_goals"]:
            return "H"
        if row["home_goals"] < row["away_goals"]:
            return "A"
        return "D"

    df["result"] = df.apply(result, axis=1)
    df["home_points"] = df["result"].map({"H": 3, "D": 1, "A": 0})
    df["away_points"] = df["result"].map({"H": 0, "D": 1, "A": 3})
    df["total_goals"] = df["home_goals"] + df["away_goals"]

    return df.sort_values(["season", "date"]).reset_index(drop=True)


def _team_perspective(matches: pd.DataFrame) -> pd.DataFrame:
    """Reshape matches into one row per team per match (home + away)."""
    played = matches[matches["status"] == "Played"].copy()

    home = played.rename(
        columns={
            "home_team": "team",
            "away_team": "opponent",
            "home_goals": "goals_for",
            "away_goals": "goals_against",
            "home_points": "points",
        }
    )[["season", "matchday", "date", "team", "opponent", "goals_for", "goals_against", "points"]]
    home["venue"] = "Home"

    away = played.rename(
        columns={
            "away_team": "team",
            "home_team": "opponent",
            "away_goals": "goals_for",
            "home_goals": "goals_against",
            "away_points": "points",
        }
    )[["season", "matchday", "date", "team", "opponent", "goals_for", "goals_against", "points"]]
    away["venue"] = "Away"

    return pd.concat([home, away], ignore_index=True)


def build_standings(team_matches: pd.DataFrame) -> pd.DataFrame:
    """Final league table per season."""
    grouped = team_matches.groupby(["season", "team"])
    table = grouped.agg(
        played=("points", "count"),
        won=("points", lambda s: (s == 3).sum()),
        drawn=("points", lambda s: (s == 1).sum()),
        lost=("points", lambda s: (s == 0).sum()),
        goals_for=("goals_for", "sum"),
        goals_against=("goals_against", "sum"),
        points=("points", "sum"),
    ).reset_index()
    table["goal_diff"] = table["goals_for"] - table["goals_against"]

    table = table.sort_values(
        ["season", "points", "goal_diff", "goals_for"], ascending=[True, False, False, False]
    )
    table["position"] = table.groupby("season").cumcount() + 1

    cols = [
        "season", "position", "team", "played", "won", "drawn", "lost",
        "goals_for", "goals_against", "goal_diff", "points",
    ]
    return table[cols].reset_index(drop=True)


def build_standings_by_matchday(team_matches: pd.DataFrame) -> pd.DataFrame:
    """Running/cumulative league table after every matchday (for trend charts)."""
    df = team_matches.sort_values(["season", "team", "matchday"]).copy()
    grp = df.groupby(["season", "team"])
    df["played"] = grp.cumcount() + 1
    df["cum_points"] = grp["points"].cumsum()
    df["cum_goal_diff"] = (df["goals_for"] - df["goals_against"]).groupby(
        [df["season"], df["team"]]
    ).cumsum()

    # Rank within each season/matchday snapshot, points first then goal
    # difference as the tiebreaker (mirrors the real Premier League rules).
    df["_rank_key"] = df["cum_points"] * 1000 + df["cum_goal_diff"]
    df["position"] = (
        df.groupby(["season", "matchday"])["_rank_key"]
        .rank(method="first", ascending=False)
        .astype(int)
    )
    df = df.drop(columns="_rank_key")

    cols = ["season", "matchday", "team", "played", "cum_points", "cum_goal_diff", "position"]
    return df[cols].sort_values(["season", "team", "matchday"]).reset_index(drop=True)


def transform():
    print("TRANSFORM: cleaning raw JSON into flat tables")
    raw = load_raw_matches()
    matches = build_matches(raw)
    team_matches = _team_perspective(matches)
    standings = build_standings(team_matches)
    standings_by_matchday = build_standings_by_matchday(team_matches)

    print(f"  matches:               {len(matches):>4} rows")
    print(f"  standings:              {len(standings):>4} rows")
    print(f"  standings_by_matchday:  {len(standings_by_matchday):>4} rows")

    return matches, standings, standings_by_matchday


if __name__ == "__main__":
    transform()
