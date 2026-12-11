"""Live snapshot for the AI Cycle Monitor preview.

Downloads daily closes for the AI basket and for the assets next to it (Yahoo,
local currency), US and euro-area series (FRED) and Entravision filings (SEC
EDGAR), and writes one JSON file the page reads. Only derived values,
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
WINDOWS = ("y", "w", "m", "m3", "m6", "y1", "q", "ytd", "all22", "all25")
# Symbols read next to the basket: two index gauges, the volatility term structure, bond volatility and a chip fund.
GAUGES = ["^SOX", "^GSPC", "^VIX", "^VIX3M", "^MOVE", "SMH"]
# Low-correlation funds the fifth light looks at: asset id -> Yahoo symbol.
SLEEVES = {"TDIV": "TDIV.AS", "EUDV": "SPYW.DE", "RSP": "RSP", "SXXP": "EXSA.DE", "EGOVS": "IBGS.AS", "EGOV": "EUNH.DE"}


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
    def months(n):   # 3, 6 and 12 months run by the calendar: from the last close on or before the same day n months earlier
        return on_or_before((idx[-1] - pd.DateOffset(months=n)).date())
    return {"y": last - 1 if last >= 1 else None, "w": last - 5 if last >= 5 else None, "m": last - 21 if last >= 21 else None,
            "m3": months(3), "m6": months(6), "y1": months(12), "q": before(quarter_start), "ytd": before(year_start), "all22": on_or_before(dt.date(2022, 11, 30)), "all25": before(dt.date(2025, 1, 1))}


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


# Rates, credit and spillover gauges: key -> (candidate series ids, units). The first id with data is used.
FRED_MORE = {
    "ecb": (("ECBDFR",), "lin"), "estr": (("ECBESTRVOLWGTTRMDMNRT",), "lin"), "sofr": (("SOFR",), "lin"), "tb3m": (("DGS3MO",), "lin"),
    "tips10": (("DFII10",), "lin"), "ig": (("BAMLC0A0CM",), "lin"), "bbb": (("BAMLC0A4CBBB",), "lin"), "ccc": (("BAMLH0A3HYC",), "lin"),
    "eu_hy": (("BAMLHE00EHYIOAS",), "lin"), "eurusd": (("DEXUSEU",), "lin"), "hicp": (("CP0000EZCCM086NEST", "CP0000EZ19M086NEST"), "pc1"),
    "bund10": (("IRLTLT01DEM156N",), "lin"), "elec": (("CUSR0000SEHF01",), "pc1"), "ndfi": (("LNFACBW027SBOG",), "lin"),
    "ndfi_yoy": (("LNFACBW027SBOG",), "pc1"), "ci_yoy": (("BUSLOANS",), "pc1"), "sloos": (("DRTSCILM",), "lin"), "mmf": (("MMMFFAQ027S",), "lin"),
}
# Series that have to be looked up by title: key -> (search text, words the title must contain, frequency, units). None is in use at the moment.
FRED_FIND = {}


def fred_find(text, must, freq, key):
    from live.extra import pick_series
    r = requests.get("https://api.stlouisfed.org/fred/series/search", timeout=40, params={
        "search_text": text, "api_key": key, "file_type": "json", "limit": 40})
    r.raise_for_status()
    return pick_series(r.json().get("seriess", []), must, freq)


def fetch_fred(series_id, units, key, start="2022-01-01"):
    r = requests.get("https://api.stlouisfed.org/fred/series/observations", timeout=40, params={
        "series_id": series_id, "api_key": key, "file_type": "json", "observation_start": start, "units": units})
    r.raise_for_status()
    obs = [(o["date"], float(o["value"])) for o in r.json()["observations"] if o["value"] not in (".", "")]
    return pd.Series([v for _, v in obs], index=pd.to_datetime([d for d, _ in obs]), dtype=float)


def level_dates(macro: dict, fetch, pairs=(("cpi", "CPIAUCSL"),)) -> None:
    """Flag a 12-month rate that lags its own index. That happens when the month a year earlier was never published."""
    for k, sid in pairs:
        if k not in macro:
            continue
        try:
            s = fetch(sid, "lin").dropna()
        except Exception:
            continue
        if len(s) and s.index[-1].strftime("%Y-%m-%d") > macro[k]["date"]:
            macro[k]["level_date"] = s.index[-1].strftime("%Y-%m-%d")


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
                  "monthly": [[d.strftime("%Y-%m"), _r(v, 3)] for d, v in m["2022-11-01":].items()]}
        if len(s) > 30 and (s.index[-1] - s.index[-21]).days < 45:  # a daily series: keep the last 90 sessions for short windows
            out[k]["d"] = daily_tail(s, 90)
    return out


def main(argv=None, now=None):
    out_path = Path(argv[1] if argv and len(argv) > 1 else ROOT / "live/out/latest.json")
    now = now or dt.datetime.now(dt.timezone.utc)
    today = now.date()
    qs = dt.date(today.year, 3 * ((today.month - 1) // 3) + 1, 1)
    ys = dt.date(today.year, 1, 1)
    baskets = yaml.safe_load(open(ROOT / "phase0/baskets.yaml"))
    syms = [b["local"] for b in baskets] + GAUGES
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
                          "ch": dict(window_changes(s, qs, ys), so=None), "ma200": vs_ma200(s), "weekly": weekly(s), "daily": daily_tail(s, 70)})
    from live import extra
    cut = {c["sym"]: px[c["sym"]][px[c["sym"]].index.date < today] for c in companies}
    ai, basket_w, worst, peak, start = {}, pd.Series(dtype=float), [], None, None
    if len(cut) >= 20:
        basket_w = extra.basket_weekly(cut)
        peak, level = extra.basket_peak(cut)
        start = extra.sell_off_start(level)
        worst = extra.worst_weeks(basket_w)
        for c in companies:
            c["pk"] = extra.change_since(cut[c["sym"]], peak)
            c["so"] = c["ch"]["so"] = extra.change_since(cut[c["sym"]], start)
        pks = [c["pk"] for c in companies if c["pk"] is not None]
        sos = [c["so"] for c in companies if c["so"] is not None]

        def mean_between(a, b):
            v = [extra.change_between(cut[c["sym"]], a, b) for c in companies]
            v = [x for x in v if x is not None]
            return _r(sum(v) / len(v)) if v else None
        dip, between = None, level[(level.index.date > peak) & (level.index.date < start)]
        if len(between):
            low = between.idxmin().date()
            dip = {"date": low.isoformat(), "chg": mean_between(peak, low)}
        ai = {"peak": peak.isoformat(), "since_peak": _r(sum(pks) / len(pks)) if pks else None, "worst": [[d.strftime("%Y-%m-%d"), _r(basket_w[d])] for d in worst],
              "worst_avg": _r(sum(basket_w[d] for d in worst) / len(worst)) if worst else None,
              "worst_med": (extra.worst_stats(basket_w, worst) or {}).get("med"),
              "vol": extra.annual_vol(basket_w), "weeks": len(basket_w), "n": len(cut),
              # the fall being measured: where it began, and how the basket got there from its high
              "start": start.isoformat(), "since_start": _r(sum(sos) / len(sos)) if sos else None,
              "gap": mean_between(peak, start) if start > peak else 0.0, "dip": dip}
    assets, evc = [], {}
    try:
        xp = extra.fetch_extra([u["sym"] for u in extra.UNIVERSE])
    except Exception as e:
        xp, errors = {}, errors + [f"extra prices: {type(e).__name__}"]
    for u in extra.UNIVERSE:
        df = xp.get(u["sym"])
        if df is None or peak is None or len(df[df.index.date < today]) < 30:
            errors.append(f"no prices: {u['id']}")
            continue
        try:
            assets.append(extra.asset_record(u, df, basket_w, worst, peak, today, qs, ys, start=start))
        except Exception as e:
            errors.append(f"asset {u['id']}: {type(e).__name__}")
    if "EVC" in xp:
        evc = extra.evc_detail(xp["EVC"], today)
        ex = xp["EVC"][xp["EVC"].index.date < today]
        evc["worst_weeks"] = extra.weeks_table(extra.weekly_returns(ex["Adj Close"]), basket_w, worst)
        evc["profile"] = extra.yahoo_profile("EVC", errors)
        last = next((a["last"] for a in assets if a["id"] == "EVC"), None)
        evc["mcap"] = extra.value_at_close(evc["profile"].get("info", {}), last)
        ua = os.environ.get("SEC_USER_AGENT")
        if ua:
            evc["sec"] = extra.sec_block(extra.EVC_CIK, ua, today, errors, getter=extra.sec_get)
        else:
            errors.append("SEC_USER_AGENT missing")
        # phase 3: the short-interest record, debt and cash from the latest filing, and the ad-tech cohort's results dates
        from live import evc as evc_mod
        try:
            evc["short_hist"] = evc_mod.update_short_history(out_path.parent / "evc_short_history.json", (evc.get("profile") or {}).get("info"))
        except Exception as e:      # an unreadable record is left as it is and reported
            evc["short_hist"] = None
            errors.append(f"short record: {type(e).__name__}")
        evc["debt"] = None
        if ua:
            try:
                evc["debt"] = evc_mod.debt_block(extra.sec_get(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{extra.EVC_CIK:010d}.json", ua).json())
            except Exception as e:
                errors.append(f"sec evc facts: {type(e).__name__}")
        info_c = {}
        for s in evc_mod.COHORT:
            for attempt in (1, 2):           # Yahoo's summary times out now and then: one more try
                tmp = []
                info_c[s] = extra.yahoo_info(s, evc_mod.COHORT_KEYS, tmp)
                if not tmp:
                    break
            errors.extend(tmp)
            if not tmp and not any(k in info_c[s] for k in ("earningsTimestampStart", "earningsTimestamp")):
                errors.append(f"yahoo info {s}: no results dates")    # Yahoo can answer with nothing instead of an error
        evc["cohort"] = evc_mod.cohort(info_c, evc_mod.COHORT, today)
    gauges = {}
    if "^SOX" in px and "^GSPC" in px:
        rel = (px["^SOX"] / px["^GSPC"]).dropna()
        rel = rel[rel.index.date < today]
        gauges["semis_vs_spx"] = {"ch": dict(window_changes(rel, qs, ys), so=extra.change_since(rel, start) if start else None), "daily": daily_tail(rel, 260)}
    fred, key = {}, os.environ.get("FRED_API_KEY", "")
    for k, (sid, units) in FRED_SERIES.items():
        if not key:
            errors.append("FRED_API_KEY missing")
            break
        try:
            fred[k] = fetch_fred(sid, units, key)
        except Exception as e:
            errors.append(f"fred {sid}: {type(e).__name__}")
    fred_ids = {k: sid for k, (sid, _) in FRED_SERIES.items()}
    if key:
        for k, (ids, units) in FRED_MORE.items():
            sid, s = extra.first_series(ids, lambda i, u=units: fetch_fred(i, u, key))
            if s is None:
                errors.append(f"fred {k}: no data")
            else:
                fred[k], fred_ids[k] = s, sid
        for k, (text, must, freq, units) in FRED_FIND.items():
            try:
                sid = fred_find(text, must, freq, key)
                if sid:
                    fred[k], fred_ids[k] = fetch_fred(sid, units, key), sid
                else:
                    errors.append(f"fred {k}: not found")
            except Exception as e:
                errors.append(f"fred {k}: {type(e).__name__}")
    for k in ("vix", "nfci", "hy"):
        if k in fred:
            s = fred[k].dropna()
            gauges[k] = {"last": _r(s.iloc[-1], 3), "date": s.index[-1].strftime("%Y-%m-%d"), "daily": daily_tail(s, 260)}
    macro = macro_block(fred)
    if key:
        level_dates(macro, lambda sid, units: fetch_fred(sid, units, key))
    for k in macro:
        macro[k]["id"] = fred_ids.get(k)
    # ---- the re-entry lights (read on weekly closes), market internals and the dollar effect
    def before_today(x):
        return None if x is None else x[x.index.date < today]

    def adj(sym):
        df = before_today(xp.get(sym))
        return None if df is None or not len(df) else df["Adj Close"].dropna()
    lights, ins, fx = {}, {}, {}
    try:
        from live import internals, reentry
        from live.evc import erp_reference as evc_ref
        spy = before_today(xp.get("SPY"))
        pe = extra.yahoo_info("SPY", ("trailingPE",), errors).get("trailingPE") if spy is not None else None
        inputs = {"world_eur": adj("EUNL.DE"), "spy": adj("SPY"), "rsp": adj("RSP"), "xlp": adj("XLP"), "xeon": adj("XEON.DE"),
                  "basket": internals.basket_level(cut) if len(cut) >= 20 else None, "closes": cut, "basket_w": basket_w if len(basket_w) else None,
                  "vix": before_today(px.get("^VIX")), "vix3m": before_today(px.get("^VIX3M")), "move": before_today(px.get("^MOVE")),
                  "hy": fred.get("hy"), "ccc": fred.get("ccc"), "y10": fred.get("y10"), "tips10": fred.get("tips10"), "estr": fred.get("estr"), "hicp": fred.get("hicp"),
                  "sleeves": {k: adj(v) for k, v in SLEEVES.items() if adj(v) is not None},
                  "spy_pe": pe, "spy_close": None if spy is None else spy["Close"].dropna(),
                  "erp_ref": evc_ref(os.environ.get("REF_FILE"))}
        if os.environ.get("REF_FILE") and inputs["erp_ref"] is None:
            errors.append("dated research: the premium reference could not be read")
        lights = reentry.run(inputs, today, out_path.parent / "reentry_history.json")
        layers = {c["sym"]: c["layer"] for c in companies}
        ins = internals.build(cut, layers, dict(inputs, smh=before_today(px.get("SMH"))), start, today)
        eur = before_today(xp.get("EURUSD=X"))
        fx = internals.fx_block(None if eur is None else eur["Close"].dropna(), adj("URTH"), adj("EUNL.DE"), qs) or {}
        if fx and fx["world"]["check"] is not None and abs(fx["world"]["check"]) > 2:
            errors.append(f"fx check: world index in dollars and in euros differ by {fx['world']['check']} points beyond the exchange rate")
    except Exception as e:  # these blocks are additions: a failure here must not cost the rest of the snapshot
        errors.append(f"re-entry blocks: {type(e).__name__}: {e}"[:160])
    # ---- phase 2: valuation, capex against cash flow, net liquidity, euro pulse. An addition: a failure here costs only these blocks
    two = {}
    try:
        from live import fundamentals

        def fred_get(sid):
            if not key:
                raise RuntimeError("no FRED key")
            return fetch_fred(sid, "lin", key, start="2025-06-01")
        ua = os.environ.get("SEC_USER_AGENT")

        def no_sec(cik, tag):
            raise RuntimeError("no SEC contact")
        two = fundamentals.build(fred, fred_get, fundamentals.sec_facts(extra.sec_get, ua) if ua else no_sec, fundamentals.yahoo_fields,
                                 fundamentals.yahoo_cash, fundamentals.fetch_bundesbank, today, errors)
    except Exception as e:
        errors.append(f"phase-two blocks: {type(e).__name__}: {e}"[:160])
    # ---- regional markets (EU, Asia-Pacific without China, China, Spain). An addition: a failure here costs only this block
    regs = {}
    try:
        from live import regions
        rp = extra.fetch_extra(regions.symbols())
        regs = regions.build(rp, today, qs, ys, errors, basket_w=basket_w if len(basket_w) else None,
                             fred_fetch=(lambda sid: fetch_fred(sid, "lin", key, start="2021-10-01")) if key else None)
    except Exception as e:
        errors.append(f"regions block: {type(e).__name__}: {e}"[:160])
    doc = {"asof_utc": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "rule": "sessions dated before the run day (UTC); local currency; closes adjusted for splits and dividends",
           "quarter_start": qs.isoformat(), "year_start": ys.isoformat(), "companies": companies, "gauges": gauges,
           "macro": macro, "ai": ai, "assets": assets, "evc": evc, "reentry": lights, "internals": ins, "fx": fx,
           "valuation": two.get("valuation"), "adtech_val": two.get("adtech_val"), "capex": two.get("capex"), "liquidity": two.get("liquidity"), "euro": two.get("euro"), "rates": two.get("rates"),
           "regions": regs, "errors": errors}
    text = json.dumps(doc, separators=(",", ":"))
    for secret in ("FRED_API_KEY", "GEMINI_API_KEY", "SEC_USER_AGENT"):
        v = os.environ.get(secret)
        if v and v in text:
            raise SystemExit(f"refusing to write: output contains {secret}")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(text)
    print(f"wrote {out_path}: {len(companies)} companies, {len(assets)} other assets, {len(doc['macro'])} macro series, {len(errors)} errors")
    for e in errors:
        print("  note:", e)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
