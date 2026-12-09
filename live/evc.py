"""Phase 3 blocks for Entravision: the short-interest record, debt and cash from SEC facts, the ad-tech cohort's results
dates, and the dated reference that the first re-entry light compares its premium with.

Pure functions; fetching stays in live.snapshot. Money leaves here in millions of dollars, rounded to the thousand.
"""
from __future__ import annotations

import datetime as dt
import json
import math
from pathlib import Path
from zoneinfo import ZoneInfo

NY = ZoneInfo("America/New_York")
COHORT = ("APP", "META", "TTD", "U", "CRTO")      # mobile user acquisition and performance ad-tech leaders
COHORT_KEYS = ("earningsTimestampStart", "isEarningsDateEstimate", "earningsTimestamp")


def _num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)


def _day(ts):
    """A Yahoo timestamp as the calendar day in New York, where these companies report."""
    return dt.datetime.fromtimestamp(ts, NY).date().isoformat() if _num(ts) else None


def _m(x):
    return None if x is None else round(x / 1e6, 3)


# ---------- short interest ----------
def short_rows(info) -> list:
    """Yahoo carries the latest settlement date and the month before it. The earlier row has shares only."""
    info = info or {}
    out = []
    if _num(info.get("sharesShortPriorMonth")) and _num(info.get("sharesShortPreviousMonthDate")):
        out.append({"date": _utc_day(info["sharesShortPreviousMonthDate"]), "shares": int(info["sharesShortPriorMonth"]), "pct_float": None, "days": None})
    if _num(info.get("sharesShort")) and _num(info.get("dateShortInterest")):
        pct = info.get("shortPercentOfFloat")
        out.append({"date": _utc_day(info["dateShortInterest"]), "shares": int(info["sharesShort"]),
                    "pct_float": round(pct * 100, 2) if _num(pct) else None, "days": round(info["shortRatio"], 2) if _num(info.get("shortRatio")) else None})
    return sorted(out, key=lambda r: r["date"])


def _utc_day(ts):
    """Settlement dates come as midnight UTC: read them in UTC, or they slip to the day before."""
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).date().isoformat()


def merge_short(old: list, new: list) -> list:
    """One row per settlement date. A figure already on file is never changed; a missing one may be filled."""
    by = {r["date"]: dict(r) for r in old or []}
    for r in new or []:
        if not _num(r.get("shares")):
            continue
        if r["date"] not in by:
            by[r["date"]] = dict(r)
            continue
        cur = by[r["date"]]
        for k, v in r.items():
            if cur.get(k) is None and v is not None:
                cur[k] = v
    return [by[k] for k in sorted(by)]


def update_short_history(path, info) -> list:
    """Read the record, add what Yahoo shows today, write it back. A file that cannot be read is left alone (ValueError)."""
    p = Path(path)
    old = []
    if p.exists():
        try:
            old = json.loads(p.read_text())
        except json.JSONDecodeError as e:
            raise ValueError(f"short-interest record unreadable: {e}") from None
        if not isinstance(old, list):
            raise ValueError("short-interest record is not a list")
    rows = merge_short(old, short_rows(info))
    if rows != old:
        p.write_text(json.dumps(rows, indent=1))
    return rows


# ---------- debt and cash from the SEC's company facts ----------
def _usd(facts, tag):
    try:
        return facts["facts"]["us-gaap"][tag]["units"]["USD"]
    except (KeyError, TypeError):
        return []


def _instants(facts, tag) -> dict:
    """Balance-sheet values by date; for a date filed more than once, the latest filing wins."""
    out = {}
    for f in _usd(facts, tag):
        if f.get("start") or not _num(f.get("val")) or not f.get("end"):
            continue
        if f["end"] not in out or str(f.get("filed", "")) >= str(out[f["end"]].get("filed", "")):
            out[f["end"]] = f
    return out


def _durations(facts, tag) -> dict:
    out = {}
    for f in _usd(facts, tag):
        if not f.get("start") or not _num(f.get("val")):
            continue
        k = (f["start"], f["end"])
        if k not in out or str(f.get("filed", "")) >= str(out[k].get("filed", "")):
            out[k] = f
    return out


def _days(a, b):
    return (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days


def _ytd_and_quarter(facts, tag, end):
    """The figure from the start of the fiscal year to `end`, and the quarter that ends there."""
    d = _durations(facts, tag)
    here = sorted((f for (a, b), f in d.items() if b == end), key=lambda f: _days(f["start"], end))
    if not here:
        return None, None
    ytd = here[-1]
    if _days(here[0]["start"], end) <= 100:
        q = here[0]["val"]
    else:
        prev = [f for (a, b), f in d.items() if a == ytd["start"] and 80 <= _days(b, end) <= 100]
        q = ytd["val"] - max(prev, key=lambda f: f["end"])["val"] if prev else None
    return ytd["val"], q


def debt_block(facts):
    """Total debt (current plus long-term part, or total long-term debt), cash and net debt at the latest balance-sheet date."""
    if not facts:
        return None
    cur, non, tot = _instants(facts, "LongTermDebtCurrent"), _instants(facts, "LongTermDebtNoncurrent"), _instants(facts, "LongTermDebt")
    cash, sec = _instants(facts, "CashAndCashEquivalentsAtCarryingValue"), _instants(facts, "MarketableSecuritiesCurrent")
    debt_at = {d: (cur[d]["val"] + non[d]["val"], max(cur[d], non[d], key=lambda f: str(f.get("filed", "")))) for d in cur if d in non}
    for d, f in tot.items():
        debt_at.setdefault(d, (f["val"], f))
    if not debt_at:
        return None
    end = max(debt_at)
    debt, src = debt_at[end]
    c = cash.get(end)
    repaid_ytd, repaid_q = _ytd_and_quarter(facts, "RepaymentsOfDebt", end)
    if repaid_ytd is None:
        repaid_ytd, repaid_q = _ytd_and_quarter(facts, "RepaymentsOfLongTermDebt", end)
    int_ytd, int_q = _ytd_and_quarter(facts, "InterestExpense", end)
    return {"period": end, "form": src.get("form"), "filed": src.get("filed"), "src": "sec", "debt": _m(debt), "cash": _m(c["val"]) if c else None,
            "securities": _m(sec[end]["val"]) if end in sec else None, "net": _m(debt - c["val"]) if c else None,
            "repaid_ytd": _m(repaid_ytd), "repaid_q": _m(repaid_q), "interest_ytd": _m(int_ytd), "interest_q": _m(int_q)}


# ---------- the cohort's results dates ----------
def cohort(info: dict, syms, today: dt.date) -> list:
    rows = []
    for s in syms:
        i = (info or {}).get(s) or {}
        nxt = _day(i.get("earningsTimestampStart"))
        if nxt and nxt < today.isoformat():
            nxt = None
        est = i.get("isEarningsDateEstimate")
        last = _day(i.get("earningsTimestamp"))
        if last and last > today.isoformat():   # once a date is confirmed Yahoo can point this at the coming results
            last = None
        rows.append({"sym": s, "next": nxt, "est": (est if isinstance(est, bool) else True) if nxt else None, "last": last})
    return rows


# ---------- the dated reference of the first light ----------
def erp_reference(path):
    """The earnings-yield premium and its 10-year median from the dated research file (page/data/analysis.json on main)."""
    if not path:
        return None
    try:
        doc = json.loads(Path(path).read_text())
        row = next(r for r in doc["ref"]["val"] if r.get("k") == "erp")
    except (OSError, ValueError, KeyError, TypeError, StopIteration):
        return None
    if not (_num(row.get("v")) and _num(row.get("median")) and isinstance(row.get("date"), str)):
        return None
    try:
        dt.date.fromisoformat(row["date"])
    except ValueError:
        return None
    return {"now": row["v"], "median": row["median"], "date": row["date"]}
