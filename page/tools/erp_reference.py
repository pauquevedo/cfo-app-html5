#!/usr/bin/env python3
"""The dated reference of the first re-entry light: the S&P 500 earnings-yield premium over the 10-year Treasury and its
10-year median, both on one basis (reported earnings), from public monthly data.

Earnings and prices: Robert Shiller's monthly data, as mirrored by the open datasets project on GitHub (trailing
12-month reported earnings over the month's average price). 10-year yield: FRED GS10 (monthly average), which also
corrects the mirror's own yield column (it is wrong for July 2019).

Usage: python3 page/tools/erp_reference.py [--write page/data/analysis.json]
Prints the reading; with --write it replaces the "erp" row of ref.val in the dated-research file.
"""
import csv, io, json, statistics, sys, urllib.request
from pathlib import Path

DATA = "https://raw.githubusercontent.com/datasets/s-and-p-500/main/data/data.csv"
FRED = "https://fred.stlouisfed.org/graph/fredgraph.csv?id=GS10&cosd=2006-01-01"


def get(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read().decode()


def compute(data_csv: str, fred_csv: str, months: int = 120) -> dict:
    gs10 = {}
    for row in csv.reader(io.StringIO(fred_csv)):
        if len(row) == 2 and row[0][:2] in ("19", "20"):
            try:
                gs10[row[0]] = float(row[1])
            except ValueError:
                pass
    prem = []
    for r in csv.DictReader(io.StringIO(data_csv)):
        if r.get("Earnings") and r.get("SP500") and r["Date"] in gs10:
            ey = float(r["Earnings"]) / float(r["SP500"]) * 100
            prem.append((r["Date"], ey, gs10[r["Date"]], ey - gs10[r["Date"]]))
    if len(prem) < months:
        raise SystemExit(f"only {len(prem)} months with both figures; {months} needed")
    w = prem[-months:]
    last = w[-1]
    y, m = int(last[0][:4]), int(last[0][5:7])
    end = f"{y + (m == 12)}-{1 if m == 12 else m + 1:02d}-01"
    import datetime as dt
    month_end = (dt.date.fromisoformat(end) - dt.timedelta(days=1)).isoformat()
    return {"k": "erp", "l": "S&P 500 earnings-yield premium over the 10-year Treasury, reported earnings", "v": round(last[3], 2),
            "median": round(statistics.median(p[3] for p in w), 2), "lo": round(min(p[3] for p in w), 2), "hi": round(max(p[3] for p in w), 2),
            "ey": round(last[1], 2), "y10": last[2], "date": month_end, "n": months, "from": w[0][0][:7], "to": last[0][:7], "src": ["shiller", "fred-gs10"]}


if __name__ == "__main__":
    row = compute(get(DATA), get(FRED))
    print(json.dumps(row, indent=1))
    if "--write" in sys.argv:
        p = Path(sys.argv[sys.argv.index("--write") + 1])
        doc = json.loads(p.read_text())
        rows = [r for r in doc.setdefault("ref", {}).setdefault("val", []) if r.get("k") != "erp"]
        doc["ref"]["val"] = rows + [row]
        p.write_text(json.dumps(doc, indent=1, ensure_ascii=False))
        print("wrote", p)
