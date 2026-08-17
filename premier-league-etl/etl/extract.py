"""
Extract step
------------
Downloads raw Premier League season data (fixtures + results) from the
free, public, no-API-key-needed openfootball project on GitHub:

    https://github.com/openfootball/football.json

Each season is a single JSON file containing every match, the date it was
played, both teams and the final/half-time score. Files are saved to
data/raw/<season>.json exactly as downloaded, so re-running extract.py
never loses the original source data.
"""

import json
from pathlib import Path

import requests

RAW_URL = (
    "https://raw.githubusercontent.com/openfootball/football.json/master/"
    "{season}/en.1.json"
)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
RAW_DIR = DATA_DIR / "raw"

# Seasons to pull. Add/remove entries here to change what the pipeline covers.
DEFAULT_SEASONS = ["2022-23", "2023-24", "2024-25", "2025-26"]


def download_season(season: str, force: bool = False) -> Path:
    """Download one season's match JSON to data/raw/. Returns the file path."""
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    out_path = RAW_DIR / f"{season}.json"

    if out_path.exists() and not force:
        print(f"  [skip] {season} already downloaded -> {out_path.name}")
        return out_path

    url = RAW_URL.format(season=season)
    print(f"  [get]  {season} <- {url}")
    resp = requests.get(url, timeout=30)
    resp.raise_for_status()

    payload = resp.json()  # sanity check it's valid JSON before saving
    out_path.write_text(json.dumps(payload, indent=2))
    print(f"         saved {len(payload.get('matches', []))} matches -> {out_path.name}")
    return out_path


def extract(seasons=None, force: bool = False):
    """Download every requested season. Returns the list of file paths."""
    seasons = seasons or DEFAULT_SEASONS
    print(f"EXTRACT: fetching {len(seasons)} season(s) of Premier League data")
    return [download_season(season, force=force) for season in seasons]


if __name__ == "__main__":
    extract()
