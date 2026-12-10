"""Phase 2 blocks: valuation, capex against operating cash flow, the Fed's net liquidity and the euro pulse.

Pure functions on series and dictionaries; the fetching is at the bottom and is called from live.snapshot.
Units: cash flows and market values leave here in billions of dollars; liquidity in trillions with changes in billions.
"""
from __future__ import annotations

import datetime as dt
import math
from decimal import ROUND_HALF_UP, Decimal

import pandas as pd
import requests


def _ok(x):
    return x is not None and not (isinstance(x, float) and (math.isnan(x) or math.isinf(x)))


def _r(x, n=2):
    """Round half away from zero on the decimal figure, so 4.545 prints 4.55 and -1.585 prints -1.59."""
    if not _ok(x):
        return None
    return float(Decimal(str(float(x))).quantize(Decimal(1).scaleb(-n), rounding=ROUND_HALF_UP))


def _last(s):
    if s is None:
        return None, None
    s = s.dropna()
    return (None, None) if not len(s) else (float(s.iloc[-1]), s.index[-1])


# ---------- Bundesbank ----------
def parse_bundesbank(text: str) -> pd.Series:
    """Daily values from the Bundesbank's CSV: lines 'YYYY-MM-DD,value,flag'. Days without a value carry a dot."""
    rows = []
    for line in (text or "").splitlines():
        p = line.split(",")
        if len(p) < 2 or len(p[0]) != 10 or p[0][4] != "-" or p[0][7] != "-":
            continue
        try:
            rows.append((pd.Timestamp(p[0]), float(p[1])))
        except ValueError:
            continue
    return pd.Series([v for _, v in rows], index=pd.DatetimeIndex([d for d, _ in rows]), dtype=float)


BUND = {"bund2": "BBSIS/D.I.ZAR.ZI.EUR.S1311.B.A604.R02XX.R.A.A._Z._Z.A", "bund10": "BBSIS/D.I.ZAR.ZI.EUR.S1311.B.A604.R10XX.R.A.A._Z._Z.A"}


def fetch_bundesbank(key: str) -> pd.Series:
    r = requests.get(f"https://api.statistiken.bundesbank.de/rest/data/{BUND[key]}", params={"format": "csv", "lang": "en", "lastNObservations": 400}, timeout=40)
    r.raise_for_status()
    return parse_bundesbank(r.text)


# ---------- net liquidity: Fed balance sheet minus the Treasury's account minus reverse repo ----------
def net_liquidity(walcl, tga, rrp, weeks: int = 52):
    """walcl and tga in millions of dollars (Wednesday levels), rrp in billions (daily). Net in trillions, changes in billions."""
    if any(x is None or not len(x.dropna()) for x in (walcl, tga, rrp)):
        return None
    walcl, tga, rrp = walcl.dropna(), tga.dropna(), rrp.dropna()
    rows = []
    for d, w in walcl.items():
        t, r = tga[:d], rrp[:d]
        if not len(t) or not len(r) or t.index[-1] != d or (d - r.index[-1]).days > 3:      # the account of the same Wednesday; reverse repo of that day or the last session before it
            continue
        rows.append((d, w, float(t.iloc[-1]), float(r.iloc[-1]) * 1000.0))
    if not rows:
        return None
    net = [(d, (w - t - r) / 1e6) for d, w, t, r in rows]
    d, w, t, r = rows[-1]
    last = _r(net[-1][1], 3)
    if not 3.0 <= last <= 9.0:
        raise ValueError(f"net liquidity {last} trillion is outside 3 to 9: a unit is wrong")

    by_day = dict(net)

    def chg(weeks_back):
        then = by_day.get(d - pd.Timedelta(weeks=weeks_back))
        return _r((net[-1][1] - then) * 1000.0, 1) if then is not None else None
    return {"date": d.strftime("%Y-%m-%d"), "walcl": _r(w / 1e6, 3), "tga": _r(t / 1e6, 3), "rrp": _r(r / 1e6, 3), "net": last,
            "d4w": chg(4), "d13w": chg(13), "w": [[x.strftime("%Y-%m-%d"), _r(v, 3)] for x, v in net[-weeks:]]}


# ---------- twelve months of a cash-flow item from the SEC's facts ----------
def _days(a, b):
    return (pd.Timestamp(b) - pd.Timestamp(a)).days


def ttm(facts):
    """facts: [{start, end, val, filed}] as the SEC stores a cash-flow item, cumulative within the fiscal year.
    Twelve months to the latest period = last full year + this year to date - the same stretch a year earlier."""
    if not facts:
        return None
    best = {}
    for f in facts:
        if not f.get("start") or not f.get("end") or not _ok(f.get("val")):
            continue
        k = (f["start"], f["end"])
        if k not in best or str(f.get("filed", "")) >= str(best[k].get("filed", "")):
            best[k] = f
    if not best:
        return None
    ytd = {}      # end -> the longest stretch that ends there
    for (a, b), f in best.items():
        if b not in ytd or _days(a, b) > _days(ytd[b]["start"], b):
            ytd[b] = f
    ends = sorted(ytd)
    cur = ytd[ends[-1]]
    span = _days(cur["start"], cur["end"])

    def full_year_before(start):
        for (a, b), f in best.items():
            if 350 <= _days(a, b) <= 380 and abs(_days(b, start) - 1) <= 6:
                return f
        return None
    if span >= 350:
        total = cur["val"]
    else:
        year = full_year_before(cur["start"])
        prior = next((f for (a, b), f in best.items() if abs(_days(a, b) - span) <= 10 and abs(_days(b, cur["end"]) - 365) <= 10), None)
        if year is None or prior is None:
            return None
        total = year["val"] + cur["val"] - prior["val"]

    def single(end):
        here = sorted((f for (a, b), f in best.items() if b == end), key=lambda f: _days(f["start"], end))
        if here and _days(here[0]["start"], end) <= 100:
            return here[0]["val"]               # the company reports the quarter on its own
        for f in reversed(here):                # otherwise a cumulative figure minus the one a quarter earlier with the same start
            prev = [g for (a, b), g in best.items() if abs(_days(a, f["start"])) <= 6 and 80 <= _days(b, end) <= 100]
            if prev:
                return f["val"] - max(prev, key=lambda g: g["end"])["val"]
        return None
    q = [[e, single(e)] for e in ends]
    q = [[e, float(v)] for e, v in q if v is not None][-5:]
    return {"period": cur["end"], "ttm": float(total), "q": q}


def yahoo_ttm(q):
    """Sum of the last four quarters of a Yahoo statement line, only when they are four consecutive quarters."""
    if q is None:
        return None
    q = q.sort_index()
    if len(q) < 4:
        return None
    last = q.iloc[-4:]
    if last.isna().any():
        return None
    gaps = [(b - a).days for a, b in zip(last.index[:-1], last.index[1:])]
    if any(g < 80 or g > 100 for g in gaps):
        return None
    return {"period": last.index[-1].strftime("%Y-%m-%d"), "ttm": float(last.sum())}


def capex_row(sym, ocf, capex, mcap, y_ocf=None, y_capex=None) -> dict:
    """One company: capex against operating cash flow over twelve months. The SEC is the source; Yahoo is the check, or the source if the SEC has nothing."""
    bn = lambda x: _r(x / 1e9, 1) if _ok(x) else None
    row = {"sym": sym, "src": None, "period": None, "ocf": None, "capex": None, "ratio": None, "fcf": None, "mcap": bn(mcap), "fcf_yield": None,
           "check_pct": None, "warn": False, "nm": None, "q": []}
    sec = ocf and capex and ocf["period"] == capex["period"]
    yah = y_ocf and y_capex and y_ocf["period"] == y_capex["period"]
    if sec:
        src, o, c, period = "sec", ocf["ttm"], abs(capex["ttm"]), ocf["period"]
        cq = dict((d, abs(v)) for d, v in capex.get("q", []))
        row["q"] = [[d, bn(v), bn(cq[d])] for d, v in ocf.get("q", []) if d in cq]
        if yah and y_ocf["period"] == period and o and c:
            gap = max(abs(y_ocf["ttm"] - o) / abs(o), abs(abs(y_capex["ttm"]) - c) / c) * 100
            row["check_pct"], row["warn"] = _r(gap, 1), gap > 2.0 + 1e-9
    elif yah and not (ocf or capex):
        src, o, c, period = "yahoo", y_ocf["ttm"], abs(y_capex["ttm"]), y_ocf["period"]
    else:
        return row
    nm = "negative" if o <= 0 else "tiny" if c / o > 10 else None      # no meaningful ratio: cash flow negative, or so small the ratio passes 1,000%
    row.update(src=src, period=period, ocf=bn(o), capex=bn(c), fcf=bn(o - c), ratio=None if nm else _r(c / o * 100, 1), nm=nm)
    if _ok(mcap) and mcap > 0:
        row["fcf_yield"] = _r((o - c) / mcap * 100, 1)
    return row


# ---------- valuation ----------
def _pos(x):
    return _r(x, 2) if _ok(x) and x > 0 else None


def valuation_block(info: dict, funds, stocks, y10, today: dt.date) -> dict:
    y10 = _r(y10, 2)
    ey = lambda pe: _r(100.0 / pe, 2) if pe else None
    out = {"asof": today.isoformat(), "funds": [], "stocks": [], "erp": None}
    for sym in funds:
        if sym in info:
            pe = _pos(info[sym].get("trailingPE"))
            out["funds"].append({"sym": sym, "pe_ttm": pe, "ey": ey(pe)})
    for sym in stocks:
        i = info.get(sym, {})
        fwd = _pos(i.get("forwardPE"))
        e = ey(fwd)
        out["stocks"].append({"sym": sym, "pe_fwd": fwd, "pe_ttm": _pos(i.get("trailingPE")), "ps": _pos(i.get("priceToSalesTrailing12Months")),
                              "ey_fwd": e, "erp_fwd": _r(e - y10, 2) if e is not None and y10 is not None else None,
                              "mcap": _r(i["marketCap"] / 1e9, 1) if _ok(i.get("marketCap")) else None})
    if funds and funds[0] in info:
        pe = _pos(info[funds[0]].get("trailingPE"))
        e = ey(pe)
        out["erp"] = {"pe_ttm": pe, "ey": e, "y10": y10, "erp": _r(e - y10, 2) if e is not None and y10 is not None else None}
    return out


# ---------- euro pulse ----------
def adtech_block(info: dict, today: dt.date) -> dict:
    """Valuation, growth and margins of each listed ad-tech company, and the trailing P/E of the sector funds it is set against."""
    pct = lambda x: _r(x * 100, 1) if _ok(x) else None
    rows = []
    for sym in ADTECH:
        i = info.get(sym, {})
        if not i:
            continue
        fcf, rev = i.get("freeCashflow"), i.get("totalRevenue")
        rows.append({"sym": sym, "mcap": _r(i["marketCap"] / 1e9, 2) if _ok(i.get("marketCap")) else None,
                     "pe_fwd": _pos(i.get("forwardPE")), "pe_ttm": _pos(i.get("trailingPE")),
                     "ev_rev": _pos(i.get("enterpriseToRevenue")), "ev_ebitda": _pos(i.get("enterpriseToEbitda")),
                     "rev_g": pct(i.get("revenueGrowth")), "gm": pct(i.get("grossMargins")), "om": pct(i.get("operatingMargins")),
                     "fcf_m": _r(fcf / rev * 100, 1) if _ok(fcf) and _ok(rev) and rev > 0 else None})
    funds = [{"sym": s, "pe_ttm": _pos(info.get(s, {}).get("trailingPE"))} for s in SECTOR_FUNDS + ("SPY", "QQQ") if info.get(s)]
    return {"asof": today.isoformat(), "stocks": rows, "funds": funds}


def euro_block(fred: dict, bund2, bund10) -> dict:
    hicp, hd = _last(fred.get("hicp"))
    dfr, dd = _last(fred.get("ecb"))
    estr, ed = _last(fred.get("estr"))
    b2, d2 = _last(bund2)
    b10, d10 = _last(bund10)
    real = None
    if hicp is not None and estr is not None:
        real = float((Decimal(str(_r(estr, 3))) - Decimal(str(_r(hicp, 2)))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    days = [d for d in (d2, d10) if d is not None]
    return {"hicp": _r(hicp, 2), "hicp_month": hd.strftime("%Y-%m") if hd is not None else None, "dfr": _r(dfr, 2), "dfr_date": dd.strftime("%Y-%m-%d") if dd is not None else None, "estr": _r(estr, 3),
            "estr_date": ed.strftime("%Y-%m-%d") if ed is not None else None, "real": real,
            "bund2": _r(b2, 2), "bund10": _r(b10, 2), "bund_date": min(days).strftime("%Y-%m-%d") if days else None,
            "slope": _r(_r(b10, 2) - _r(b2, 2), 2) if b2 is not None and b10 is not None else None}


def rate_gap(us2, de2):
    """Two-year yields, United States minus Germany, on the last day both have."""
    if us2 is None or de2 is None:
        return None
    both = pd.concat([us2.dropna(), de2.dropna()], axis=1, join="inner").dropna()
    if not len(both):
        return None
    u, g = _r(both.iloc[-1, 0], 2), _r(both.iloc[-1, 1], 2)
    return {"us2": u, "de2": g, "gap": _r(u - g, 2), "date": both.index[-1].strftime("%Y-%m-%d")}


# ---------- assembling the blocks; every source is passed in, so the tests run without a network ----------
OCF_TAG = "NetCashProvidedByUsedInOperatingActivities"
CAPEX_TAGS = ("PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets")
CIK = {"MSFT": 789019, "GOOGL": 1652044, "AMZN": 1018724, "META": 1326801, "ORCL": 1341439}
FUNDS = ("SPY", "QQQ", "RSP", "SMH")
STOCKS = ("MSFT", "GOOGL", "AMZN", "META", "ORCL", "NVDA")
INFO_KEYS = ("forwardPE", "trailingPE", "priceToSalesTrailing12Months", "marketCap",
             "enterpriseToRevenue", "enterpriseToEbitda", "revenueGrowth", "grossMargins", "operatingMargins", "freeCashflow", "totalRevenue")
# listed ad tech with Entravision, and the US sector funds it is compared with on the AdTech tab
ADTECH = ("APP", "TTD", "MGNI", "PUBM", "CRTO", "DSP", "PERI", "APPS", "U", "NEXN", "ZETA", "TBLA", "MNTN", "EVC")
SECTOR_FUNDS = ("XLK", "IGV", "XLC", "XLY", "XLF", "XLV", "XLI", "XLE", "XLP", "XLU")


def _note(errors, what, e):
    errors.append(f"{what}: {type(e).__name__}"[:120])


def _facts(sec_get, cik, tag):
    return sec_get(cik, tag).get("units", {}).get("USD", [])


def build(fred: dict, fred_get, sec_get, info_get, cash_get, bund_get, today: dt.date, errors: list) -> dict:
    info = {}
    for sym in FUNDS + STOCKS + ADTECH + SECTOR_FUNDS:
        for attempt in (1, 2):          # Yahoo's summary times out now and then: one more try before giving up
            try:
                info[sym] = info_get(sym) or {}
                break
            except Exception as e:
                if attempt == 2:
                    _note(errors, f"yahoo info {sym}", e)
    y10, _ = _last(fred.get("y10"))
    out = {"valuation": valuation_block(info, FUNDS, STOCKS, y10, today), "adtech_val": adtech_block(info, today)}
    rows = []
    for sym, cik in CIK.items():
        ocf = capex = y_o = y_c = None
        try:
            ocf = ttm(_facts(sec_get, cik, OCF_TAG))
            for tag in CAPEX_TAGS:
                try:
                    c = ttm(_facts(sec_get, cik, tag))
                except LookupError:
                    c = None
                if c and (capex is None or c["period"] > capex["period"]):
                    capex = c
        except Exception as e:
            _note(errors, f"sec facts {sym}", e)
        if not (ocf and capex and ocf["period"] == capex["period"]):
            if not any(x.startswith(f"sec facts {sym}") for x in errors):
                errors.append(f"sec facts {sym}: no twelve-month figure")
            ocf = capex = None
        try:
            lines = cash_get(sym) or {}
            y_o, y_c = yahoo_ttm(lines.get("ocf")), yahoo_ttm(lines.get("capex"))
        except Exception as e:
            _note(errors, f"yahoo cash flow {sym}", e)
        rows.append(capex_row(sym, ocf, capex, info.get(sym, {}).get("marketCap"), y_o, y_c))
    out["capex"] = {"asof": today.isoformat(), "rows": rows}
    try:
        out["liquidity"] = net_liquidity(fred_get("WALCL"), fred_get("WDTGAL"), fred_get("RRPONTSYD"))
    except Exception as e:
        out["liquidity"] = None
        _note(errors, "liquidity", e)
    bund = {}
    for k in BUND:
        try:
            b = bund_get(k)
            bund[k] = b[b.index.date < today] if b is not None else None
        except Exception as e:
            _note(errors, f"bundesbank {k}", e)
    out["euro"] = euro_block(fred, bund.get("bund2"), bund.get("bund10"))
    out["rates"] = rate_gap(fred.get("y2"), bund.get("bund2"))
    return out


def yahoo_cash(sym: str) -> dict:
    import yfinance as yf
    q = yf.Ticker(sym).quarterly_cashflow
    pick = lambda name: q.loc[name].astype(float) if name in q.index else None
    return {"ocf": pick("Operating Cash Flow"), "capex": pick("Capital Expenditure")}


def yahoo_fields(sym: str) -> dict:
    import yfinance as yf
    i = yf.Ticker(sym).info or {}
    return {k: i[k] for k in INFO_KEYS if isinstance(i.get(k), (int, float)) and not isinstance(i.get(k), bool)}


def sec_facts(getter, ua: str):
    """getter is live.extra.sec_get. A label a company does not use answers 404: that is a missing label, not a failure."""
    def get(cik, tag):
        try:
            return getter(f"https://data.sec.gov/api/xbrl/companyconcept/CIK{cik:010d}/us-gaap/{tag}.json", ua).json()
        except requests.HTTPError as e:
            if e.response is not None and e.response.status_code == 404:
                raise LookupError(tag) from None
            raise
    return get
