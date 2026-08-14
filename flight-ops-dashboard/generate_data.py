#!/usr/bin/env python3
"""
Synthetic flight-operations data generator.

Produces a year of realistic (but entirely synthetic) domestic flight
records: 6 fictional carriers flying between 12 major US airports, with
seasonal, day-of-week and hour-of-day effects on delays and cancellations.

Outputs:
  flights.csv  - full raw dataset (one row per flight)
  data.js      - the same data, compacted into arrays and embedded as a
                 JS global (window.FLIGHT_DATA) for the dashboard to load
                 without needing a server or CORS-friendly fetch.

Deterministic: re-running with the same SEED reproduces the same dataset.
"""
import csv
import json
import random
from datetime import date, timedelta

SEED = 20260814
random.seed(SEED)

# --- Reference data ------------------------------------------------------

# Fixed order matters: it maps 1:1 to the dashboard's categorical color
# slots (blue, orange, aqua, yellow, magenta, green), so keep this order
# in sync with the AIRLINES array in index.html.
AIRLINES = [
    {"name": "Aurora Air",       "code": "AA1", "delay_bias": -1, "delay_std": 12, "cancel_mult": 0.8},
    {"name": "Cobalt Airlines",  "code": "CB2", "delay_bias": 4,  "delay_std": 18, "cancel_mult": 1.0},
    {"name": "Falcon Express",   "code": "FX3", "delay_bias": 9,  "delay_std": 25, "cancel_mult": 1.8},
    {"name": "Meridian Air",     "code": "MD4", "delay_bias": 6,  "delay_std": 20, "cancel_mult": 1.2},
    {"name": "Skyline Airways",  "code": "SK5", "delay_bias": 2,  "delay_std": 15, "cancel_mult": 0.9},
    {"name": "Vantage Air",      "code": "VT6", "delay_bias": 7,  "delay_std": 22, "cancel_mult": 1.3},
]

AIRPORTS = ["ORD", "LAX", "JFK", "ATL", "DFW", "SEA", "DEN", "SFO", "MIA", "BOS", "PHX", "IAH"]

# Approximate great-circle-ish distances (miles) between hub pairs, just
# for a bit of realism in the "distance" column. Falls back to a random
# plausible value for any pair not listed.
KNOWN_DIST = {
    ("ORD", "LAX"): 1745, ("ORD", "JFK"): 740, ("ORD", "ATL"): 606, ("ORD", "DFW"): 802,
    ("JFK", "LAX"): 2475, ("JFK", "MIA"): 1090, ("JFK", "SFO"): 2586, ("ATL", "MIA"): 594,
    ("ATL", "DFW"): 731, ("DFW", "DEN"): 641, ("DEN", "SEA"): 1024, ("SEA", "SFO"): 679,
    ("SFO", "LAX"): 337, ("PHX", "LAX"): 370, ("PHX", "DFW"): 868, ("IAH", "ATL"): 689,
    ("BOS", "JFK"): 187, ("BOS", "ORD"): 867, ("MIA", "IAH"): 964, ("DEN", "ORD"): 888,
}

def route_distance(o, d):
    key = (o, d) if (o, d) in KNOWN_DIST else (d, o)
    return KNOWN_DIST.get(key, random.randint(400, 2200))

# Seasonal delay multiplier by month (1=Jan ... 12=Dec): winter storms and
# summer thunderstorms push delays up; shoulder months are calmer.
MONTH_DELAY_MULT = {1: 1.45, 2: 1.4, 3: 1.1, 4: 0.95, 5: 0.9, 6: 1.15,
                     7: 1.3, 8: 1.25, 9: 0.85, 10: 0.85, 11: 1.1, 12: 1.5}
# Winter-storm season also drives most cancellations.
MONTH_CANCEL_MULT = {1: 3.2, 2: 3.0, 3: 1.4, 4: 0.8, 5: 0.6, 6: 0.9,
                      7: 1.1, 8: 1.0, 9: 0.6, 10: 0.6, 11: 1.2, 12: 3.4}
# Monday=0 ... Sunday=6: Fri/Sun/Mon are the heavy travel days.
DOW_DELAY_MULT = {0: 1.1, 1: 0.9, 2: 0.85, 3: 1.0, 4: 1.2, 5: 0.8, 6: 1.15}

# Scheduled departure hour buckets, weighted toward morning/evening peaks,
# with a matching delay multiplier for later-day cascading delays.
HOUR_WEIGHTS = [1,1,1,1,1,2,8,10,9,7,6,6,7,7,6,7,8,9,8,7,5,3,2,1]
HOUR_DELAY_MULT = {h: (0.7 if h < 9 else 1.0 if h < 15 else 1.25 if h < 20 else 1.4) for h in range(24)}

BASE_CANCEL_RATE = 0.014
ON_TIME_THRESHOLD_MIN = 15  # industry-standard "on time" = arrives within 15 min of schedule

START = date(2025, 1, 1)
END = date(2025, 12, 31)
FLIGHTS_PER_DAY = 12  # ~4,380 flights/year across 6 carriers, 12 airports

def gen_flights():
    rows = []
    d = START
    while d <= END:
        n = FLIGHTS_PER_DAY + random.randint(-2, 3)
        for _ in range(n):
            airline_i = random.randint(0, len(AIRLINES) - 1)
            airline = AIRLINES[airline_i]
            origin, dest = random.sample(AIRPORTS, 2)
            hour = random.choices(range(24), weights=HOUR_WEIGHTS, k=1)[0]

            cancel_p = BASE_CANCEL_RATE * MONTH_CANCEL_MULT[d.month] * airline["cancel_mult"]
            cancelled = random.random() < cancel_p

            if cancelled:
                dep_delay = None
                arr_delay = None
            else:
                mult = MONTH_DELAY_MULT[d.month] * DOW_DELAY_MULT[d.weekday()] * HOUR_DELAY_MULT[hour]
                mean = airline["delay_bias"] * mult
                std = airline["delay_std"] * (0.6 + 0.4 * mult)
                dep_delay = round(random.gauss(mean, std))
                dep_delay = max(dep_delay, -20)  # earliest realistic early departure
                # arrival delay tracks departure delay, with partial in-air recovery
                # and its own weather-driven noise.
                arr_delay = round(dep_delay * random.uniform(0.75, 1.05) + random.gauss(0, 6))

            rows.append({
                "date": d.isoformat(),
                "airline": airline["name"],
                "flight_no": f"{airline['code']}{random.randint(100, 2999)}",
                "origin": origin,
                "dest": dest,
                "distance_mi": route_distance(origin, dest),
                "sched_dep_hour": hour,
                "dep_delay_min": dep_delay,
                "arr_delay_min": arr_delay,
                "cancelled": cancelled,
            })
        d += timedelta(days=1)
    return rows

def write_csv(rows, path):
    fields = ["date", "airline", "flight_no", "origin", "dest", "distance_mi",
              "sched_dep_hour", "dep_delay_min", "arr_delay_min", "cancelled"]
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        for r in rows:
            w.writerow(r)

def write_js(rows, path):
    airline_index = {a["name"]: i for i, a in enumerate(AIRLINES)}
    airport_index = {code: i for i, code in enumerate(AIRPORTS)}
    # Compact row: [dateStr, airlineIdx, originIdx, destIdx, hour, depDelay|null, arrDelay|null, cancelled(0/1), distance]
    compact = []
    for r in rows:
        compact.append([
            r["date"],
            airline_index[r["airline"]],
            airport_index[r["origin"]],
            airport_index[r["dest"]],
            r["sched_dep_hour"],
            r["dep_delay_min"],
            r["arr_delay_min"],
            1 if r["cancelled"] else 0,
            r["distance_mi"],
        ])

    payload = {
        "meta": {
            "generated_by": "generate_data.py",
            "seed": SEED,
            "rows": len(compact),
            "date_range": [START.isoformat(), END.isoformat()],
            "columns": ["date", "airlineIdx", "originIdx", "destIdx", "schedHour",
                        "depDelayMin", "arrDelayMin", "cancelled", "distanceMi"],
            "onTimeThresholdMin": ON_TIME_THRESHOLD_MIN,
        },
        "airlines": [a["name"] for a in AIRLINES],
        "airports": AIRPORTS,
        "rows": compact,
    }
    with open(path, "w") as f:
        f.write("// Auto-generated by generate_data.py — do not hand-edit.\n")
        f.write("// Re-run `python3 generate_data.py` to regenerate both data.js and flights.csv.\n")
        f.write("window.FLIGHT_DATA = ")
        json.dump(payload, f, separators=(",", ":"))
        f.write(";\n")

if __name__ == "__main__":
    rows = gen_flights()
    write_csv(rows, "flights.csv")
    write_js(rows, "data.js")
    n_cancelled = sum(1 for r in rows if r["cancelled"])
    print(f"Generated {len(rows)} flights ({n_cancelled} cancelled, "
          f"{n_cancelled / len(rows):.1%}) from {START} to {END}.")
