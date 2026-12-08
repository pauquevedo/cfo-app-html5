"""Probe result model and status rules (phase 0, throwaway)."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Literal, Sequence

Status = Literal["ok", "short", "stale", "empty", "error", "skipped"]
Frequency = Literal["daily", "weekly", "monthly", "quarterly", "annual", "news", "none"]

CALENDAR_LIMITS = {"monthly": 75, "quarterly": 140, "annual": 500, "news": 7}
BUSINESS_LIMITS = {"daily": 3, "weekly": 10}


@dataclass
class ProbeResult:
    id: str
    source: str
    identifier: str
    status: Status
    first: date | None
    last: date | None
    n_obs: int
    years: float
    d1: bool | None
    seconds: float
    error: str | None
    meta: dict = field(default_factory=dict)


def previous_business_day(d: date) -> date:
    d -= timedelta(days=1)
    while d.weekday() >= 5:
        d -= timedelta(days=1)
    return d


def business_days_after(last: date, run_date: date) -> int:
    n, d = 0, last + timedelta(days=1)
    while d <= run_date:
        if d.weekday() < 5:
            n += 1
        d += timedelta(days=1)
    return n


def evaluate(dates: Sequence[date], *, id: str, source: str, identifier: str, frequency: Frequency,
             min_years: float, run_date: date, seconds: float, meta: dict | None = None) -> ProbeResult:
    meta = dict(meta or {})
    ds = sorted(dates)
    if not ds:
        return ProbeResult(id, source, identifier, "empty", None, None, 0, 0.0, None, seconds, None, meta)
    first, last = ds[0], ds[-1]
    years = (last - first).days / 365.25
    if frequency in BUSINESS_LIMITS:
        stale = business_days_after(last, run_date) > BUSINESS_LIMITS[frequency]
    elif frequency in CALENDAR_LIMITS:
        stale = (run_date - last).days > CALENDAR_LIMITS[frequency]
    else:
        stale = False
    d1 = None
    if frequency == "daily":
        d1 = last >= previous_business_day(run_date)
        meta["ahead"] = last >= run_date
    status: Status = "stale" if stale else ("short" if years < min_years else "ok")
    return ProbeResult(id, source, identifier, status, first, last, len(ds), years, d1, seconds, None, meta)


def error_result(id: str, source: str, identifier: str, error: str, seconds: float) -> ProbeResult:
    return ProbeResult(id, source, identifier, "error", None, None, 0, 0.0, None, seconds, error[:300], {})


def skipped_result(id: str, source: str, identifier: str, reason: str) -> ProbeResult:
    return ProbeResult(id, source, identifier, "skipped", None, None, 0, 0.0, None, 0.0, reason[:300], {})


def check_result(id: str, source: str, identifier: str, *, passed: bool, detail: str | None,
                 seconds: float, meta: dict) -> ProbeResult:
    return ProbeResult(id, source, identifier, "ok" if passed else "error", None, None, 0, 0.0, None,
                       seconds, None if passed else (detail or "check failed")[:300], dict(meta))
