"""Live snapshot for the AI Cycle Monitor preview.

Downloads daily closes for the basket (Yahoo, local currency) and US macro
series (FRED), and writes one JSON file the page reads. Only derived values,
dates and series go into the file; no keys, no personal data.
"""
from __future__ import annotations

import datetime as dt
import json
import math
import os
import sys
from pathlib import Path

import pandas as pd
import requests
import yaml

ROOT = Path(__file__).resolve().parents[1]
LAYER = {"energy": "energy", "chips": "chips", "infrastructure": "infra", "applications": "apps"}
SUB = {"power_cooling": "pow", "raw_materials": "mat", "equipment": "eqp", "foundry": "fab", "design_memory": "des",
       "network_servers": "net", "datacenters_neoclouds": "dc", "hyperscalers": "hyp", "applications": "app"}
REGION = {"us": "us", "europe": "eu", "china_hk": "cn", "asia_ex_china": "as"}
WINDOWS = ("y", "w", "m", "q", "ytd", "all22", "all25")


def _r(x, n=2):
    return None if x is None or (isinstance(x, float) and math.isnan(x)) else round(float(x), n)


def window_bases(idx: pd.DatetimeIndex, quarter_start: dt.date, year_start: dt.date) -> dict:
    """Position of the base session for each window in a series of sessions (ascending)."""
    last = len(idx) - 1
    def before(day: dt.date):
        pos = idx.searchsorted(pd.Timestamp(day)) - 1
        return pos if pos >= 0 else None
    def on_or_before(day: dt.date):
        pos = idx.searchsorted(pd.Timestamp(day), side="right") - 1
        return pos if pos >= 0 else 0
    return {"y": last - 1 if last >= 1 else None, "w": last - 5 if last >= 5 else None, "m": last - 21 if last >= 21 else None,
            "q": before(quarter_start), "ytd": before(year_start), "all22": on_or_before(dt.date(2022, 11, 30)), "all25": before(dt.date(2025, 1, 1))}


def window_changes(s: pd.Series, quarter_start: dt.date, year_start: dt.date) -> dict:
    s = s.dropna()
    if len(s) < 2:
        return {k: None for k in WINDOWS}
    b = window_bases(s.index, quarter_start, year_start)
    last = s.iloc[-1]
    return {k: (None if b[k] is None else _r((last / s.iloc[b[k]] - 1) * 100)) for k in WINDOWS}


def vs_ma200(s: pd.Series):
    s = s.dropna()
    if len(s) < 200:
        return None
    return _r((s.iloc[-1] / s.iloc[-200:].mean() - 1) * 100)


def weekly(s: pd.Series, start: str = "2022-11-25"):
    w = s.dropna()[start:].resample("W-FRI").last().dropna()
    return [[d.strftime("%Y-%m-%d"), _r(v, 4)] for d, v in w.items()]


def daily_tail(s: pd.Series, n: int = 260):
    t = s.dropna().iloc[-n:]
    return [[d.strftime("%Y-%m-%d"), _r(v, 4)] for d, v in t.items()]


def cut_today(df: pd.DataFrame, today: dt.date) -> pd.DataFrame:
    """D-1 rule: keep only sessions dated before today (UTC)."""
    return df[df.index.date < today]


def fetch_prices(symbols, start="2022-10-01"):
    import yfinance as yf
    data = yf.download(symbols, start=start, auto_adjust=True, progress=False, group_by="ticker", threads=True)
    out = {}
    for s in symbols:
        try:
            col = data[s]["Close"] if isinstance(data.columns, pd.MultiIndex) else data["Close"]
            col = col.dropna()
            if len(col):
                col.index = pd.to_datetime(col.index).tz_localize(None)
                out[s] = col
        except KeyError:
            pass
    return out


FRED_SERIES = {
    "fed_upper": ("DFEDTARU", "lin"), "fed_lower": ("DFEDTARL", "lin"), "y10": ("DGS10", "lin"), "y2": ("DGS2", "lin"),
    "curve": ("T10Y2Y", "lin"), "cpi": ("CPIAUCSL", "pc1"), "pce": ("PCEPILFE", "pc1"), "unrate": ("UNRATE", "lin"),
    "payrolls": ("PAYEMS", "chg"), "claims": ("IC4WSA", "lin"), "gdp": ("A191RL1Q225SBEA", "lin"), "nfci": ("NFCI", "lin"),
    "dollar": ("DTWEXBGS", "lin"), "mortgage": ("MORTGAGE30US", "lin"), "gas": ("GASREGW", "lin"), "sentiment": ("UMCSENT", "lin"),
    "vix": ("VIXCLS", "lin"), "hy": ("BAMLH0A0HYM2", "lin"),
}


def fetch_fred(series_id, units, key, start="2022-01-01"):
    r = requests.get("https://api.stlouisfed.org/fred/series/observations", timeout=40, params={
        "series_id": series_id, "api_key": key, "file_type": "json", "observation_start": start, "units": units})
    r.raise_for_status()
    obs = [(o["date"], float(o["value"])) for o in r.json()["observations"] if o["value"] not in (".", "")]
    return pd.Series([v for _, v in obs], index=pd.to_datetime([d for d, _ in obs]), dtype=float)


def macro_block(fred: dict) -> dict:
    out = {}
    for k, s in fred.items():
        s = s.dropna()
        if s.empty:
            continue
        prev = s.iloc[-2] if len(s) > 1 else None
        m = s.resample("ME").last().dropna()
        out[k] = {"last": _r(s.iloc[-1], 3), "date": s.index[-1].strftime("%Y-%m-%d"), "prev": _r(prev, 3),
                  "prev_date": s.index[-2].strftime("%Y-%m-%d") if len(s) > 1 else None,
                  "m30": _r(s[: s.index[-1] - pd.Timedelta(days=30)].iloc[-1], 3) if len(s[: s.index[-1] - pd.Timedelta(days=30)]) else None,
                  "monthly": [[d.strftime("%Y-%m"), _r(v, 3)] for d, v in m["2023-12-01":].items()]}
    return out


def main(argv=None):
    out_path = Path(argv[1] if argv and len(argv) > 1 else ROOT / "live/out/latest.json")
    now = dt.datetime.now(dt.timezone.utc)
    today = now.date()
    qs = dt.date(today.year, 3 * ((today.month - 1) // 3) + 1, 1)
    ys = dt.date(today.year, 1, 1)
    baskets = yaml.safe_load(open(ROOT / "phase0/baskets.yaml"))
    syms = [b["local"] for b in baskets] + ["^SOX", "^GSPC"]
    errors = []
    try:
        px = fetch_prices(syms)
    except Exception as e:  # network or library failure: still write a file
        px, errors = {}, errors + [f"prices: {type(e).__name__}"]
    companies = []
    for b in baskets:
        s = px.get(b["local"])
        if s is None or len(s) < 2:
            errors.append(f"no prices: {b['local']}")
            continue
        s = s[s.index.date < today]
        companies.append({"name": b["name"], "sym": b["local"], "t": b["local"].split(".")[0].lstrip("^"),
                          "layer": LAYER[b["layer"]], "sub": SUB[b["sublayer"]], "reg": REGION[b["region"]],
                          "last": _r(s.iloc[-1], 4), "last_date": s.index[-1].strftime("%Y-%m-%d"), "first_date": s.index[0].strftime("%Y-%m-%d"),
                          "ch": window_changes(s, qs, ys), "ma200": vs_ma200(s), "weekly": weekly(s), "daily": daily_tail(s, 60)})
    gauges = {}
    if "^SOX" in px and "^GSPC" in px:
        rel = (px["^SOX"] / px["^GSPC"]).dropna()
        rel = rel[rel.index.date < today]
        gauges["semis_vs_spx"] = {"ch": window_changes(rel, qs, ys), "daily": daily_tail(rel, 260)}
    fred, key = {}, os.environ.get("FRED_API_KEY", "")
    for k, (sid, units) in FRED_SERIES.items():
        if not key:
            errors.append("FRED_API_KEY missing")
            break
        try:
            fred[k] = fetch_fred(sid, units, key)
        except Exception as e:
            errors.append(f"fred {sid}: {type(e).__name__}")
    for k in ("vix", "nfci", "hy"):
        if k in fred:
            s = fred[k].dropna()
            gauges[k] = {"last": _r(s.iloc[-1], 3), "date": s.index[-1].strftime("%Y-%m-%d"), "daily": daily_tail(s, 260)}
    doc = {"asof_utc": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "rule": "sessions dated before the run day (UTC); local currency; total return not included",
           "quarter_start": qs.isoformat(), "year_start": ys.isoformat(), "companies": companies, "gauges": gauges,
           "macro": macro_block(fred), "errors": errors}
    text = json.dumps(doc, separators=(",", ":"))
    for secret in ("FRED_API_KEY", "GEMINI_API_KEY", "SEC_USER_AGENT"):
        v = os.environ.get(secret)
        if v and v in text:
            raise SystemExit(f"refusing to write: output contains {secret}")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(text)
    print(f"wrote {out_path}: {len(companies)} companies, {len(doc['macro'])} macro series, {len(errors)} errors")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
