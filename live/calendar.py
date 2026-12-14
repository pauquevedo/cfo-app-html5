"""The real calendar for "The week ahead": what is scheduled in the next two weeks.

Sources, all official or the same feeds the rest of the snapshot uses:
- Fed rate decisions: the FOMC calendar on federalreserve.gov (the decision is the last day of each meeting).
- ECB rate decisions: the ECB's calendar of Governing Council meetings (day 2, followed by the press conference).
- US data releases: FRED's release calendar (needs FRED_API_KEY), limited to the releases that move markets.
- Results: Yahoo Finance's next earnings date for every company in the snapshot and Entravision.

Run after live.snapshot: `python -m live.calendar live/out/latest.json`. It adds a "calendar" block to that file.
A source that fails is recorded under "sources" and leaves the rest of the calendar intact.
"""
import datetime as dt
import json
import os
import re
import sys
import time
from zoneinfo import ZoneInfo

import requests

BERLIN = ZoneInfo("Europe/Berlin")
DAYS = 14
UA = {"User-Agent": "Mozilla/5.0 (compatible; simplemente-finanzas calendar)"}
FOMC_URL = "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm"
ECB_URL = "https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html"

# FRED release names (lower case, matched from the start) -> (title on the page, key of the latest reading in latest.json macro)
FRED_RELEASES = [
    ("consumer price index", "US inflation (CPI)", "cpi"),
    ("employment situation", "US jobs report", "payrolls"),
    ("gross domestic product", "US GDP", "gdp"),
    ("personal income and outlays", "US PCE inflation and spending", "pce"),
    ("producer price index", "US producer prices (PPI)", None),
    ("advance monthly sales for retail and food services", "US retail sales", None),
    ("surveys of consumers", "US consumer sentiment", "sentiment"),
    ("university of michigan", "US consumer sentiment", "sentiment"),
    ("job openings and labor turnover survey", "US job openings (JOLTS)", None),
]
MONTHS = {m: i for i, m in enumerate(["january", "february", "march", "april", "may", "june", "july", "august",
                                       "september", "october", "november", "december"], 1)}


def parse_fomc(html: str) -> list:
    """Decision days (the last day of each meeting) from the Fed's FOMC calendar page."""
    out = []
    years = [(m.start(), int(m.group(1))) for m in re.finditer(r"(\d{4}) FOMC Meetings", html)]
    for i, (pos, year) in enumerate(years):
        end = min([p for p, _ in years if p > pos], default=len(html))
        seg = html[pos:end]
        for mon, days in re.findall(r'fomc-meeting__month[^>]*>\s*<strong>([^<]+)</strong>.*?fomc-meeting__date[^>]*>([^<]+)<', seg, re.S):
            mons = [MONTHS.get(x.strip().lower()) for x in mon.split("/")]
            nums = re.findall(r"\d+", days)
            if not nums or not mons[-1]:
                continue
            try:
                out.append(dt.date(year, mons[-1], int(nums[-1])))
            except ValueError:
                continue
    return sorted(set(out))


def parse_ecb(html: str) -> list:
    """ECB rate-decision days: the monetary policy meeting day that is followed by the press conference."""
    text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " | ", html))
    out = []
    for d in re.findall(r"(\d\d/\d\d/\d{4})[ |]+Governing Council of the ECB: monetary policy meeting[^|]*?followed by press conference", text):
        dd, mm, yy = (int(x) for x in d.split("/"))
        out.append(dt.date(yy, mm, dd))
    return sorted(set(out))


def match_release(name: str):
    n = (name or "").strip().lower()
    for start, title, key in FRED_RELEASES:
        if n.startswith(start):
            return title, key
    return None


def fred_events(rows: list, start: dt.date, end: dt.date) -> list:
    """FRED release_dates rows -> calendar events inside the window, one per title and day."""
    out, seen = [], set()
    for r in rows:
        m = match_release(r.get("release_name"))
        if not m:
            continue
        try:
            d = dt.date.fromisoformat(r["date"])
        except (KeyError, ValueError):
            continue
        if start <= d <= end and (d, m[0]) not in seen:
            seen.add((d, m[0]))
            out.append({"d": d.isoformat(), "kind": "macro", "title": m[0], "key": m[1], "src": "FRED release calendar"})
    return out


def earnings_events(cals: dict, names: dict, start: dt.date, end: dt.date) -> list:
    """Yahoo calendars (symbol -> {"Earnings Date": [...]}) -> results days inside the window.
    Yahoo gives one date once the company has set it, and a range of two while it is an estimate."""
    out = []
    for sym, cal in cals.items():
        ds = cal.get("Earnings Date") or []
        ds = [x for x in (ds if isinstance(ds, (list, tuple)) else [ds]) if x]
        try:
            ds = sorted({dt.date.fromisoformat(str(x)[:10]) for x in ds})
        except ValueError:
            continue
        if not ds or not (start <= ds[0] <= end):
            continue
        est = len(ds) > 1
        out.append({"d": ds[0].isoformat(), "kind": "earnings", "title": names.get(sym, sym) + " results", "sym": sym,
                    "est": est, "to": ds[-1].isoformat() if est else None, "src": "Yahoo Finance"})
    return out


def _get(url, **kw):
    r = requests.get(url, timeout=40, headers=UA, **kw)
    r.raise_for_status()
    return r


def build(latest: dict, today: dt.date, key: str = "", getter=_get, yahoo=None, yahoo_pause=0.2) -> dict:
    start, end = today, today + dt.timedelta(days=DAYS - 1)
    events, sources = [], {}

    try:
        fomc = [d for d in parse_fomc(getter(FOMC_URL).text) if start <= d <= end]
        events += [{"d": d.isoformat(), "kind": "cb", "title": "Fed rate decision", "key": "fed", "src": "Federal Reserve, FOMC calendar"} for d in fomc]
        sources["fed"] = "ok"
    except Exception as e:
        sources["fed"] = f"failed: {type(e).__name__}"

    try:
        ecb = [d for d in parse_ecb(getter(ECB_URL).text) if start <= d <= end]
        events += [{"d": d.isoformat(), "kind": "cb", "title": "ECB rate decision", "key": "ecb", "src": "ECB, Governing Council calendar"} for d in ecb]
        sources["ecb"] = "ok"
    except Exception as e:
        sources["ecb"] = f"failed: {type(e).__name__}"

    if key:
        try:
            r = getter("https://api.stlouisfed.org/fred/releases/dates", params={
                "api_key": key, "file_type": "json", "realtime_start": start.isoformat(), "realtime_end": end.isoformat(),
                "include_release_dates_with_no_data": "true", "sort_order": "asc", "limit": 1000})
            rows = r.json().get("release_dates", [])
            got = fred_events(rows, start, end)
            events += got
            sources["fred"] = f"ok, {len(rows)} release dates read, {len(got)} kept"
        except Exception as e:
            sources["fred"] = f"failed: {type(e).__name__}"
    else:
        sources["fred"] = "skipped: FRED_API_KEY missing"

    names = {c["sym"]: c.get("name") or c.get("t") for c in latest.get("companies", []) if c.get("sym")}
    names.setdefault("EVC", "Entravision")
    cals, failed = {}, 0
    if yahoo is None:
        def yahoo(sym):
            import yfinance as yf
            return yf.Ticker(sym).calendar or {}
    for sym in names:
        try:
            cals[sym] = yahoo(sym) or {}
        except Exception:
            failed += 1
        if yahoo_pause:
            time.sleep(yahoo_pause)
    events += earnings_events(cals, names, start, end)
    sources["yahoo"] = f"{len(names) - failed} of {len(names)} companies answered"

    order = {"cb": 0, "macro": 1, "earnings": 2}
    events.sort(key=lambda e: (e["d"], order.get(e["kind"], 9), e["title"]))
    return {"asof_utc": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "from": start.isoformat(),
            "to": end.isoformat(), "events": events, "sources": sources}


def main(argv=None):
    argv = argv or sys.argv[1:]
    path = argv[0] if argv else "live/out/latest.json"
    with open(path) as f:
        latest = json.load(f)
    today = dt.datetime.now(BERLIN).date()
    latest["calendar"] = build(latest, today, os.environ.get("FRED_API_KEY", ""))
    with open(path, "w") as f:
        json.dump(latest, f, separators=(",", ":"))
    c = latest["calendar"]
    print(f"calendar: {len(c['events'])} events {c['from']}..{c['to']}; {c['sources']}")


if __name__ == "__main__":
    main()
