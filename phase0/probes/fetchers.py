"""One fetcher per probe kind (phase 0, throwaway). Network calls record metadata only."""
from __future__ import annotations

import csv
import io
import os
import re
import time
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Callable, Iterable
from urllib.parse import urlparse

import feedparser
import pandas as pd
import requests

USER_AGENT = "cfo-app-html5 phase0 pauquevedo@users.noreply.github.com"
TIMEOUT_S = 30
GEMINI_TIMEOUT_S = 120
PAUSES = {"sec.gov": 0.2, "yahoo": 0.5}


class MissingKey(Exception):
    """A key the probe needs is not set in the environment."""


@dataclass
class Fetched:
    dates: list[date]
    meta: dict = field(default_factory=dict)


# ---------- parsing (pure) ----------

def _to_date(value, date_format: str | None = None) -> date:
    s = str(value).strip()
    if date_format == "roc_yyymm":
        return date(int(s[:-2]) + 1911, int(s[-2:]), 1)
    if date_format == "roc_yyymmdd":
        return date(int(s[:-4]) + 1911, int(s[-4:-2]), int(s[-2:]))
    return date.fromisoformat(s[:10])


def parse_csv_dates(text: str, date_col: int | str, value_col: int | str, missing: str = ".") -> list[date]:
    rows = list(csv.reader(io.StringIO(text)))
    if len(rows) < 2:
        return []
    head = rows[0]
    try:
        di = date_col if isinstance(date_col, int) else head.index(date_col)
        vi = value_col if isinstance(value_col, int) else head.index(value_col)
    except ValueError:
        return []
    out = []
    for r in rows[1:]:
        if len(r) <= max(di, vi) or r[vi].strip() in ("", missing):
            continue
        try:
            out.append(_to_date(r[di]))
        except ValueError:
            continue
    return sorted(out)


def parse_json_dates(payload, records_path: list[str], date_field: str | None, where: dict | None = None,
                     date_format: str | None = None, value_field: str | None = None, missing: str = ".") -> list[date]:
    cur = payload
    for key in records_path:
        if not isinstance(cur, dict) or key not in cur:
            return []
        cur = cur[key]
    if not isinstance(cur, list):
        return []
    out = []
    for rec in cur:
        try:
            if date_field is None:
                out.append(_to_date(rec, date_format))
                continue
            if not isinstance(rec, dict):
                continue
            if where and any(str(rec.get(k)) != str(v) for k, v in where.items()):
                continue
            if value_field is not None and str(rec.get(value_field, "")).strip() in ("", missing):
                continue
            if rec.get(date_field) not in (None, ""):
                out.append(_to_date(rec[date_field], date_format))
        except (ValueError, TypeError):
            continue
    return sorted(out)


def parse_feed(text: str) -> tuple[list[date], str | None]:
    parsed = feedparser.parse(text)
    dates, title = [], None
    for entry in parsed.entries:
        t = entry.get("published_parsed") or entry.get("updated_parsed")
        if t:
            dates.append(date(t.tm_year, t.tm_mon, t.tm_mday))
        if title is None and entry.get("title"):
            title = entry.get("title")
    return sorted(dates), title


def parse_gdelt(payload: dict) -> list[date]:
    out = []
    for article in (payload or {}).get("articles", []) or []:
        try:
            out.append(datetime.strptime(article["seendate"], "%Y%m%dT%H%M%SZ").date())
        except (KeyError, ValueError):
            continue
    return sorted(out)


def parse_grounding(payload: dict) -> dict:
    candidates = (payload or {}).get("candidates") or [{}]
    gm = candidates[0].get("groundingMetadata", {}) or {}
    queries = len(gm.get("webSearchQueries", []) or [])
    sources = len(gm.get("groundingChunks", []) or [])
    return {"grounded": queries >= 1 and sources >= 1, "queries": queries, "sources": sources,
            "model": (payload or {}).get("modelVersion")}


def summarize_history(df: pd.DataFrame) -> tuple[list[date], float | None]:
    if df is None or df.empty or "Close" not in df:
        return [], None
    ok = df[df["Close"].notna()]
    dates = [pd.Timestamp(i).date() for i in ok.index]
    tail = ok.tail(60)
    value = float((tail["Close"] * tail["Volume"]).mean()) if "Volume" in tail and len(tail) else None
    return dates, value


def name_matches(expected: str, found: str | None) -> bool:
    if not found:
        return False
    word = next((w for w in re.findall(r"[A-Za-z]+", expected) if len(w) >= 3), None)
    return bool(word) and word.lower() in found.lower()


def redact(text: str, secrets: Iterable[str]) -> str:
    for secret in secrets:
        if secret and len(secret) >= 8:
            text = text.replace(secret, "***")
    return text


# ---------- network ----------

def _pause(url: str) -> None:
    host = urlparse(url).hostname or ""
    for key, seconds in PAUSES.items():
        if key in host:
            time.sleep(seconds)


def headers_for(url: str) -> dict:
    """SEC asks every client to declare a name and an email; it comes from SEC_USER_AGENT."""
    host = urlparse(url).hostname or ""
    declared = os.environ.get("SEC_USER_AGENT")
    if declared and (host == "sec.gov" or host.endswith(".sec.gov")):
        return {"User-Agent": declared, "Accept-Encoding": "gzip, deflate"}
    return {"User-Agent": USER_AGENT}


def _get(url: str, *, params: dict | None = None, timeout: float = TIMEOUT_S) -> requests.Response:
    _pause(url)
    return requests.get(url, params=params, headers=headers_for(url), timeout=timeout)


def fetch_csv(url: str, date_col: int | str, value_col: int | str, missing: str = ".") -> Fetched:
    resp = _get(url)
    resp.raise_for_status()
    dates = parse_csv_dates(resp.text, date_col, value_col, missing)
    meta = {"http_status": resp.status_code, "bytes": len(resp.content)}
    if not dates:
        meta["body_head"] = resp.text[:80]
    return Fetched(dates, meta)


def fetch_json(url: str, records_path: list[str], date_field: str | None, where: dict | None = None,
               date_format: str | None = None, value_field: str | None = None, key_env: str | None = None) -> Fetched:
    params = None
    if key_env:
        key = os.environ.get(key_env)
        if not key:
            raise MissingKey(f"{key_env} not set")
        params = {"api_key": key}
    resp = _get(url, params=params)
    resp.raise_for_status()
    dates = parse_json_dates(resp.json(), records_path, date_field, where, date_format, value_field)
    return Fetched(dates, {"http_status": resp.status_code, "bytes": len(resp.content)})


def fetch_yahoo(symbol: str) -> Fetched:
    import yfinance as yf  # imported here so tests need no network stack
    time.sleep(PAUSES["yahoo"])
    ticker = yf.Ticker(symbol)
    df = ticker.history(period="max", auto_adjust=True)
    dates, value = summarize_history(df)
    meta: dict = {"avg_value_60d": value}
    try:
        info = ticker.get_info() or {}
        meta["name"] = info.get("longName") or info.get("shortName")
        meta["currency"] = info.get("currency")
    except Exception as exc:  # metadata is optional
        meta["name"], meta["currency"], meta["info_error"] = None, None, str(exc)[:120]
    return Fetched(dates, meta)


def fetch_feed(url: str) -> Fetched:
    resp = _get(url)
    resp.raise_for_status()
    dates, title = parse_feed(resp.text)
    return Fetched(dates, {"http_status": resp.status_code, "items": len(dates), "first_title": title})


def fetch_gdelt(query: str, domains: list[str]) -> Fetched:
    domain_clause = " OR ".join(f"domainis:{d}" for d in domains)
    params = {"query": f"{query} ({domain_clause})", "mode": "artlist", "format": "json",
              "maxrecords": 250, "timespan": "24h", "sort": "datedesc"}
    resp = _get("https://api.gdeltproject.org/api/v2/doc/doc", params=params)
    resp.raise_for_status()
    dates = parse_gdelt(resp.json())
    return Fetched(dates, {"http_status": resp.status_code, "items": len(dates)})


def fetch_page(url: str, marker: str | None = None, min_bytes: int = 0) -> Fetched:
    resp = _get(url)
    meta = {"http_status": resp.status_code, "bytes": len(resp.content)}
    if resp.status_code != 200:
        detail = f"http {resp.status_code}"
    elif marker and marker not in resp.text:
        detail = "marker missing"
    elif len(resp.content) < min_bytes:
        detail = f"body under {min_bytes} bytes"
    else:
        detail = None
    meta["passed"], meta["detail"] = detail is None, detail
    return Fetched([], meta)


def fetch_gemini(model: str, prompt: str) -> Fetched:
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        raise MissingKey("GEMINI_API_KEY not set")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    body = {"contents": [{"parts": [{"text": prompt}]}], "tools": [{"google_search": {}}]}
    resp = requests.post(url, json=body, timeout=GEMINI_TIMEOUT_S,
                         headers={"x-goog-api-key": key, "User-Agent": USER_AGENT})
    resp.raise_for_status()
    meta = parse_grounding(resp.json())
    meta["passed"] = meta["grounded"]
    meta["detail"] = None if meta["grounded"] else "not grounded"
    return Fetched([], meta)


FETCHERS: dict[str, Callable[..., Fetched]] = {"csv": fetch_csv, "json": fetch_json, "yahoo": fetch_yahoo,
    "feed": fetch_feed, "gdelt": fetch_gdelt, "page": fetch_page, "gemini": fetch_gemini}
