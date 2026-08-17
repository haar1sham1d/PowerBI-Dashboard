#!/usr/bin/env python3
"""
Premier League ETL — run the whole pipeline in one command:

    python run_etl.py

Extract  -> download season JSON from openfootball/football.json (GitHub)
Transform -> clean into matches / standings / standings_by_matchday tables
Load     -> write CSVs + a SQLite db to data/processed/, ready for
            Power BI, Tableau, Excel, or anything else that reads CSV/SQL.
Dashboard -> rebuild dashboard/premier_league_dashboard.html from the fresh data.

Options:
    python run_etl.py --seasons 2023-24 2024-25   # only pull specific seasons
    python run_etl.py --force                     # re-download even if cached
    python run_etl.py --no-dashboard               # skip rebuilding the HTML dashboard
"""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "etl"))
sys.path.insert(0, str(Path(__file__).resolve().parent / "dashboard"))

from extract import DEFAULT_SEASONS, extract  # noqa: E402
from load import load  # noqa: E402
from transform import transform  # noqa: E402


def main():
    parser = argparse.ArgumentParser(description="Premier League ETL pipeline")
    parser.add_argument(
        "--seasons", nargs="+", default=DEFAULT_SEASONS,
        help=f"Seasons to pull, e.g. 2023-24 2024-25 (default: {DEFAULT_SEASONS})",
    )
    parser.add_argument(
        "--force", action="store_true", help="Re-download raw data even if already cached",
    )
    parser.add_argument(
        "--no-dashboard", action="store_true", help="Skip rebuilding the HTML dashboard",
    )
    args = parser.parse_args()

    extract(seasons=args.seasons, force=args.force)
    matches, standings, standings_by_matchday = transform()
    load(matches, standings, standings_by_matchday)

    if not args.no_dashboard:
        from build_dashboard import build as build_dashboard

        build_dashboard()

    print("\nDone. Outputs are in data/processed/ — see README.md for how to")
    print("plug them into Power BI or Tableau.")


if __name__ == "__main__":
    main()
