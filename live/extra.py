"""Beyond the AI basket: Entravision, its peers, and the assets a euro or dollar investor holds next to AI.

Everything here is derived from public sources: Yahoo daily closes (adjusted for splits and
distributions), SEC EDGAR filings and FRED. No keys and no personal data are written out.
"""
from __future__ import annotations

import datetime as dt
import math
import time
import xml.etree.ElementTree as ET

import numpy as np
import pandas as pd
import requests

from live.snapshot import daily_tail, vs_ma200, weekly, window_changes

EVC_CIK = 1109116


def _u(id_, sym, name, grp, ccy="USD", paths=False):
    return {"id": id_, "sym": sym, "name": name, "grp": grp, "ccy": ccy, "paths": paths}


UNIVERSE = [
    _u("EVC", "EVC", "Entravision", "evc", paths=True),
    # advertising technology peers
    _u("APP", "APP", "AppLovin", "adtech", paths=True), _u("TTD", "TTD", "The Trade Desk", "adtech", paths=True),
    _u("MGNI", "MGNI", "Magnite", "adtech", paths=True), _u("PUBM", "PUBM", "PubMatic", "adtech", paths=True),
    _u("CRTO", "CRTO", "Criteo", "adtech", paths=True), _u("DSP", "DSP", "Viant", "adtech", paths=True),
    _u("PERI", "PERI", "Perion", "adtech", paths=True), _u("APPS", "APPS", "Digital Turbine", "adtech", paths=True),
    _u("U", "U", "Unity", "adtech", paths=True), _u("NEXN", "NEXN", "Nexxen", "adtech", paths=True),
    _u("ZETA", "ZETA", "Zeta Global", "adtech", paths=True), _u("TBLA", "TBLA", "Taboola", "adtech", paths=True),
    _u("MNTN", "MNTN", "MNTN", "adtech", paths=True),
    # US broadcast and Spanish-language media peers
    _u("NXST", "NXST", "Nexstar", "media", paths=True), _u("GTN", "GTN", "Gray Media", "media", paths=True),
    _u("SSP", "SSP", "E.W. Scripps", "media", paths=True), _u("SBGI", "SBGI", "Sinclair", "media", paths=True),
    _u("IHRT", "IHRT", "iHeartMedia", "media", paths=True), _u("TSQ", "TSQ", "Townsquare Media", "media", paths=True),
    _u("UONE", "UONE", "Urban One", "media", paths=True), _u("SGA", "SGA", "Saga Communications", "media", paths=True),
    _u("MDIA", "MDIA", "MediaCo (Estrella)", "media", paths=True), _u("TV", "TV", "Grupo Televisa", "media", paths=True),
    # broad equity
    _u("SPY", "SPY", "S&P 500", "equity", paths=True), _u("RSP", "RSP", "S&P 500, equal weight", "equity", paths=True),
    _u("QQQ", "QQQ", "Nasdaq 100", "equity", paths=True), _u("WLD", "EUNL.DE", "MSCI World", "equity", "EUR", paths=True),
    _u("URTH", "URTH", "MSCI World", "equity"), _u("SXXP", "EXSA.DE", "STOXX Europe 600", "equity", "EUR"),
    # dividend and value
    _u("VHYL", "VHYL.AS", "Global high-dividend stocks", "dividend", "EUR", paths=True), _u("TDIV", "TDIV.AS", "Developed-market dividend leaders", "dividend", "EUR"),
    _u("EUDV", "SPYW.DE", "Euro dividend aristocrats", "dividend", "EUR"), _u("EMDV", "EUNY.DE", "Emerging-market dividend stocks", "dividend", "EUR"),
    _u("SCHD", "SCHD", "US dividend stocks", "dividend"), _u("VTV", "VTV", "US value stocks", "dividend"),
    _u("WVAL", "IS3S.DE", "World value stocks", "dividend", "EUR", paths=True), _u("EVAL", "CEMS.DE", "European value stocks", "dividend", "EUR"),
    # bonds
    _u("SHY", "SHY", "US Treasuries, 1 to 3 years", "bond"), _u("IEF", "IEF", "US Treasuries, 7 to 10 years", "bond", paths=True),
    _u("TLT", "TLT", "US Treasuries, 20 years and over", "bond"), _u("AGG", "AGG", "US aggregate bonds", "bond", paths=True),
    _u("LQD", "LQD", "US investment-grade corporates", "bond", paths=True), _u("HYG", "HYG", "US high-yield corporates", "bond", paths=True),
    _u("EGOVS", "IBGS.AS", "Euro government bonds, 1 to 3 years", "bond", "EUR"), _u("EGOV", "EUNH.DE", "Euro government bonds", "bond", "EUR", paths=True),
    _u("ECRP", "EUN5.DE", "Euro investment-grade corporates", "bond", "EUR", paths=True), _u("EHY", "EUNW.DE", "Euro high-yield corporates", "bond", "EUR"),
    _u("GAGG", "EUNA.DE", "Global aggregate bonds, euro-hedged", "bond", "EUR"),
    # cash
    _u("XEON", "XEON.DE", "Euro overnight-rate fund", "cash", "EUR", paths=True), _u("CSH2", "CSH2.PA", "Euro overnight-rate fund (Amundi)", "cash", "EUR"),
    _u("ERNE", "IS3M.DE", "Euro ultrashort bonds", "cash", "EUR"), _u("SGOV", "SGOV", "US Treasury bills, 0 to 3 months", "cash", paths=True),
    _u("BIL", "BIL", "US Treasury bills, 1 to 3 months", "cash"),
    # other
    _u("GLD", "GLD", "Gold", "other", paths=True), _u("GLDE", "4GLD.DE", "Gold", "other", "EUR"), _u("EURUSD", "EURUSD=X", "Dollars per euro", "fx"),
    # US sectors and themes outside the AI basket
    _u("XLF", "XLF", "Financials", "sector"), _u("KBE", "KBE", "Banks", "sector", paths=True), _u("KRE", "KRE", "Regional banks", "sector"),
    _u("KIE", "KIE", "Insurers", "sector"), _u("BIZD", "BIZD", "Private-credit funds (BDCs)", "sector", paths=True),
    _u("XLU", "XLU", "Utilities", "sector", paths=True), _u("XLI", "XLI", "Industrials", "sector"), _u("XLB", "XLB", "Materials", "sector"),
    _u("XLE", "XLE", "Energy", "sector"), _u("XLRE", "XLRE", "Real estate", "sector"), _u("XLP", "XLP", "Consumer staples", "sector", paths=True),
    _u("XLV", "XLV", "Health care", "sector"), _u("XLY", "XLY", "Consumer discretionary", "sector", paths=True), _u("XLC", "XLC", "Communication services", "sector", paths=True),
    _u("XLK", "XLK", "Technology", "sector", paths=True), _u("IGV", "IGV", "Software", "sector", paths=True), _u("PAVE", "PAVE", "US infrastructure builders", "sector"),
    _u("CPER", "CPER", "Copper", "sector"),
    _u("EUBK", "EXV1.DE", "European banks", "sector", "EUR"), _u("EUUT", "EXH9.DE", "European utilities", "sector", "EUR"),
    # listed private-credit lenders and managers
    _u("OWL", "OWL", "Blue Owl", "lender"), _u("APO", "APO", "Apollo", "lender"), _u("ARES", "ARES", "Ares", "lender"),
    _u("KKR", "KKR", "KKR", "lender"), _u("BX", "BX", "Blackstone", "lender"), _u("OBDC", "OBDC", "Blue Owl Capital Corp", "lender"),
    # large US banks
    _u("JPM", "JPM", "JPMorgan Chase", "bank"), _u("BAC", "BAC", "Bank of America", "bank"), _u("C", "C", "Citigroup", "bank"),
    _u("WFC", "WFC", "Wells Fargo", "bank"), _u("GS", "GS", "Goldman Sachs", "bank"), _u("MS", "MS", "Morgan Stanley", "bank"),
]


def _r(x, n=2):
    return None if x is None or (isinstance(x, float) and (math.isnan(x) or math.isinf(x))) else round(float(x), n)


# ---------- statistics against the AI basket ----------
def worst_stats(asset: pd.Series, dates):
    """The typical move in those weeks: the median, and how many of them were falls. An average hides a single huge week."""
    vals = [float(asset[d]) for d in dates if d in asset.index]
    if not vals:
        return None
    return {"med": _r(float(np.median(vals))), "down": sum(1 for v in vals if v < 0), "n": len(vals)}


def weeks_table(asset: pd.Series, basket: pd.Series, dates) -> list:
    """Week by week: the basket's return and the asset's, in the order given."""
    return [[d.strftime("%Y-%m-%d"), _r(basket[d]), _r(asset[d]) if d in asset.index else None] for d in dates]


def weekly_returns(s: pd.Series) -> pd.Series:
    """Week-on-week change in per cent (weeks end on Friday). A week still in progress is left out."""
    s = s.dropna()
    if len(s) < 2:
        return pd.Series(dtype=float)
    w = s.resample("W-FRI").last().dropna()
    if len(w) and s.index[-1].date() < w.index[-1].date():
        w = w.iloc[:-1]
    return (w.pct_change() * 100).dropna()


def rel_stats(asset: pd.Series, basket: pd.Series, weeks: int) -> dict:
    """Correlation and beta of an asset's weekly returns against the basket's, over the last `weeks` weeks."""
    j = pd.concat([asset, basket], axis=1, join="inner").dropna().iloc[-weeks:]
    n = len(j)
    if n < max(8, weeks // 2):
        return {"corr": None, "beta": None, "n": n}
    a, b = j.iloc[:, 0].to_numpy(), j.iloc[:, 1].to_numpy()
    vb, va = float(np.var(b)), float(np.var(a))
    if vb == 0 or va == 0:
        return {"corr": None, "beta": None, "n": n}
    cov = float(np.mean((a - a.mean()) * (b - b.mean())))
    return {"corr": _r(cov / math.sqrt(va * vb)), "beta": _r(cov / vb), "n": n}


def worst_weeks(basket: pd.Series, n: int = 10, lookback: int = 104) -> list:
    return list(basket.iloc[-lookback:].nsmallest(n).index)


def avg_in_weeks(asset: pd.Series, dates) -> float | None:
    vals = [asset[d] for d in dates if d in asset.index]
    return _r(sum(vals) / len(vals)) if vals else None


def high_low(s: pd.Series, days: int = 365) -> dict:
    """High and low close of the last 52 weeks, counted in calendar days back from the last close."""
    s = s.dropna()
    t = s[s.index > s.index[-1] - pd.Timedelta(days=days)]
    hi, lo = t.idxmax(), t.idxmin()
    return {"hi": _r(t[hi], 4), "hi_date": hi.strftime("%Y-%m-%d"), "lo": _r(t[lo], 4), "lo_date": lo.strftime("%Y-%m-%d"),
            "from_hi": _r((t.iloc[-1] / t[hi] - 1) * 100)}


def change_since(s: pd.Series, day: dt.date):
    s = s.dropna()
    pos = s.index.searchsorted(pd.Timestamp(day), side="right") - 1
    if pos < 0 or not len(s):
        return None
    return _r((s.iloc[-1] / s.iloc[pos] - 1) * 100)


def change_between(s: pd.Series, a: dt.date, b: dt.date):
    """Change in per cent from the last close on or before `a` to the last close on or before `b`."""
    s = s.dropna()
    i, j = s.index.searchsorted(pd.Timestamp(a), side="right") - 1, s.index.searchsorted(pd.Timestamp(b), side="right") - 1
    if i < 0 or j < 0 or not len(s):
        return None
    return _r((s.iloc[j] / s.iloc[i] - 1) * 100)


def sell_off_start(level: pd.Series, tol: float = 0.03, gap: int = 10) -> dt.date:
    """The day the current fall began: the highest close of the last spell in which the index stood within `tol` of its high.

    With one peak this is the peak. If the index fell, came back to near the high and fell again, it is the later high:
    measuring everything from the first peak would mix two different falls.
    """
    level = level.dropna()
    top = float(level.max())
    near = [i for i in range(int(level.values.argmax()), len(level)) if level.iloc[i] >= (1 - tol) * top]
    spell = [near[-1]]
    for i in reversed(near[:-1]):
        if spell[-1] - i > gap:
            break
        spell.append(i)
    best = max(spell, key=lambda i: (level.iloc[i], -i))
    return level.index[best].date()


def trailing_yield(divs: pd.Series, last_close: float, today: dt.date) -> float:
    if divs is None or not len(divs) or not last_close:
        return 0.0
    recent = divs[divs.index > pd.Timestamp(today) - pd.Timedelta(days=365)]
    return _r(float(recent.sum()) / last_close * 100)


def basket_peak(prices: dict, sessions: int = 260):
    """Equal-weight index of the basket, rebalanced daily, over the last `sessions`; returns (peak day, level)."""
    df = pd.DataFrame(prices).sort_index().ffill()
    r = df.pct_change(fill_method=None).mean(axis=1, skipna=True).fillna(0.0).iloc[-sessions:]
    r.iloc[0] = 0.0
    level = 100 * (1 + r).cumprod()
    return level.idxmax().date(), level


def pending_distribution(df: pd.DataFrame):
    """A monthly payer whose latest payout the source has not recorded yet.

    Returns (ex-day, amount) estimated from the fund's own pattern (same day of the month, last amount), or None.
    Yahoo lists a distribution some days after the ex-day; until then the price drop looks like a loss.
    """
    divs, idx = df["Dividends"][df["Dividends"] > 0], df.index
    if len(divs) < 6 or not len(idx):
        return None
    last, prev = idx[-1], divs.index[-1]
    if len(divs[divs.index > last - pd.Timedelta(days=365)]) < 10:
        return None  # not a monthly payer
    if (last.year * 12 + last.month) - (prev.year * 12 + prev.month) != 1:
        return None  # already recorded this month, or the pattern is broken
    def session_of_month(d):
        return int(idx[(idx.year == d.year) & (idx.month == d.month)].searchsorted(d))
    usual = int(np.median([session_of_month(d) for d in divs.index[-6:]]))
    this_month = idx[(idx.year == last.year) & (idx.month == last.month)]
    if len(this_month) < usual + 4:
        return None  # give the source three sessions to record it
    return this_month[usual], float(divs.iloc[-1])


def basket_weekly(prices: dict, min_members: int = 20) -> pd.Series:
    """Equal-weight average of the members' weekly returns; weeks with too few members are left out."""
    df = pd.DataFrame({k: weekly_returns(s) for k, s in prices.items()})
    return df.mean(axis=1, skipna=True)[df.count(axis=1) >= min_members].dropna()


def annual_vol(w: pd.Series, weeks: int = 52):
    t = w.iloc[-weeks:]
    return _r(float(t.std()) * math.sqrt(52)) if len(t) >= 26 else None


# ---------- FRED helpers ----------
def first_series(candidates, fetch):
    """Try series ids in order and return (id, series) for the first one that has observations."""
    for sid in candidates:
        try:
            s = fetch(sid)
        except Exception:
            continue
        if s is not None and len(s):
            return sid, s
    return None, None


def pick_series(found: list, must: tuple, freq: str = "M"):
    for f in found:
        title = (f.get("title") or "").lower()
        if f.get("frequency_short") == freq and all(m in title for m in must):
            return f.get("id")
    return None


# ---------- SEC EDGAR ----------
ITEMS = {"1.01": "Material agreement", "1.02": "Agreement ended", "2.01": "Acquisition or disposal completed", "2.02": "Results of operations",
         "2.03": "New debt obligation", "2.05": "Restructuring costs", "2.06": "Impairment", "3.02": "Unregistered share sale", "4.01": "Change of auditor",
         "5.02": "Director or officer change", "5.03": "Bylaw change", "5.07": "Shareholder vote", "7.01": "Regulation FD disclosure", "8.01": "Other events"}
FORMS = {"10-Q": "Quarterly report", "10-K": "Annual report", "4": "Insider transaction", "4/A": "Insider transaction, amended", "144": "Notice of a proposed insider sale",
         "DEF 14A": "Proxy statement", "DEFA14A": "Additional proxy material", "SC 13G": "Large holder report", "SC 13G/A": "Large holder report, amended",
         "SCHEDULE 13G": "Large holder report", "SCHEDULE 13G/A": "Large holder report, amended", "SC 13D": "Activist holder report", "SC 13D/A": "Activist holder report, amended",
         "SCHEDULE 13D": "Activist holder report", "SCHEDULE 13D/A": "Activist holder report, amended", "S-8": "Share plan registration", "3": "New insider", "5": "Annual insider statement",
         "8-K": "Current report", "8-K/A": "Current report, amended", "ARS": "Annual report to shareholders", "11-K": "Employee plan annual report", "SD": "Conflict minerals report"}


def raw_doc(primary: str) -> str:
    return primary.split("/", 1)[1] if primary.startswith("xsl") and "/" in primary else primary


def filing_rows(sub: dict, cik: int, limit: int = 40) -> list:
    r = (sub.get("filings") or {}).get("recent") or {}
    out = []
    for i, acc in enumerate(r.get("accessionNumber", [])[:limit]):
        form, doc = r["form"][i], r["primaryDocument"][i]
        items = [x for x in (r.get("items", [""] * (i + 1))[i] or "").split(",") if x and x != "9.01"]
        if form.startswith("8-K") and items:
            desc = "; ".join(f"{ITEMS.get(x, 'Item')} ({x})" for x in items[:2])
        else:
            desc = FORMS.get(form) or (r.get("primaryDocDescription", [""] * (i + 1))[i] or form)
        out.append({"form": form, "date": r["filingDate"][i], "desc": desc,
                    "url": f"https://www.sec.gov/Archives/edgar/data/{cik}/{acc.replace('-', '')}/{doc}", "acc": acc, "doc": doc})
    return out


def _txt(node, path):
    el = node.find(path) if node is not None else None
    return el.text.strip() if el is not None and el.text else ""


def _num(node, path):
    try:
        return float(_txt(node, path))
    except ValueError:
        return None


def parse_form4(xml: str) -> list:
    """Non-derivative transactions of one Form 4, one dict per line of Table I."""
    try:
        root = ET.fromstring(xml)
    except ET.ParseError:
        return []
    owners = root.findall("reportingOwner")
    who = " / ".join(_txt(o, "reportingOwnerId/rptOwnerName").title() for o in owners)
    rel = owners[0].find("reportingOwnerRelationship") if owners else None
    flag = lambda p: _txt(rel, p).lower() in ("1", "true")
    title = _txt(rel, "officerTitle")
    role = title if flag("isOfficer") and title else "Director" if flag("isDirector") else "10% owner" if flag("isTenPercentOwner") else "Officer" if flag("isOfficer") else "Other"
    plan = _txt(root, "aff10b5One").lower() in ("1", "true")
    rows = []
    for t in root.findall("nonDerivativeTable/nonDerivativeTransaction"):
        shares, price = _num(t, "transactionAmounts/transactionShares/value"), _num(t, "transactionAmounts/transactionPricePerShare/value")
        rows.append({"date": _txt(t, "transactionDate/value"), "who": who, "role": role, "code": _txt(t, "transactionCoding/transactionCode"),
                     "shares": shares, "price": price, "value": round(shares * price) if shares and price else None,
                     "ad": _txt(t, "transactionAmounts/transactionAcquiredDisposedCode/value"),
                     "after": _num(t, "postTransactionAmounts/sharesOwnedFollowingTransaction/value"), "plan": plan,
                     "indirect": _txt(t, "ownershipNature/directOrIndirectOwnership/value") == "I"})
    return rows


def sec_get(url: str, ua: str) -> requests.Response:
    time.sleep(0.25)  # SEC fair-access limit is 10 requests a second; stay far below it
    r = requests.get(url, headers={"User-Agent": ua, "Accept-Encoding": "gzip, deflate"}, timeout=40)
    r.raise_for_status()
    return r




def sec_block(cik: int, ua: str, today: dt.date, errors: list, getter=sec_get) -> dict:
    """Recent filings and about a year of insider transactions, read from EDGAR. The contact string is never returned."""
    try:
        sub = getter(f"https://data.sec.gov/submissions/CIK{cik:010d}.json", ua).json()
    except Exception as e:
        errors.append(f"sec submissions: {type(e).__name__}")
        return {}
    rows = filing_rows(sub, cik, limit=400)
    since = (today - dt.timedelta(days=400)).isoformat()
    form4 = [x for x in rows if x["form"] in ("4", "4/A") and x["date"] >= since]
    insider, failed, seen = [], 0, set()
    for f in form4[:80]:  # newest first, so an amendment is read before the filing it corrects
        try:
            xml = getter(f"https://www.sec.gov/Archives/edgar/data/{cik}/{f['acc'].replace('-', '')}/{raw_doc(f['doc'])}", ua).text
        except Exception:
            failed += 1
            continue
        mine = set()
        for row in parse_form4(xml):
            key = (row.get("who"), row.get("date"), row.get("code"), row.get("shares"), row.get("price"), row.get("ad"))
            mine.add(key)
            if key in seen:
                continue  # the same transaction, already taken from a later filing
            row.update({"filed": f["date"], "url": f["url"], "amended": f["form"] == "4/A"})
            insider.append(row)
        seen |= mine
    if failed:
        errors.append(f"sec form 4: {failed} not read")
    f144 = [x for x in rows if x["form"] == "144" and x["date"] >= since]
    keep = [{"form": x["form"], "date": x["date"], "desc": x["desc"], "url": x["url"]} for x in rows if x["form"] not in ("4", "4/A", "144", "3", "5")][:14]
    return {"name": sub.get("name"), "filings": keep, "insider": insider, "form4_filings": len(form4),
            "form144": {"n": len(f144), "last": f144[0]["date"] if f144 else None}, "since": since}


# ---------- Yahoo: prices for the extra universe, and the company profile ----------
def fetch_extra(symbols, start="2022-10-01") -> dict:
    import yfinance as yf
    data = yf.download(symbols, start=start, auto_adjust=False, actions=True, progress=False, group_by="ticker", threads=True)
    out = {}
    for s in symbols:
        try:
            df = data[s].dropna(subset=["Close"])
        except KeyError:
            continue
        if len(df):
            df = df.copy()
            df.index = pd.to_datetime(df.index).tz_localize(None)
            out[s] = df
    return out


INFO_KEYS = ("marketCap", "enterpriseValue", "sharesOutstanding", "floatShares", "sharesShort", "sharesShortPriorMonth", "shortPercentOfFloat", "shortRatio",
             "dateShortInterest", "heldPercentInsiders", "heldPercentInstitutions", "trailingPE", "forwardPE", "priceToSalesTrailing12Months", "beta",
             "averageVolume", "dividendRate", "exDividendDate", "totalCash", "totalDebt", "totalRevenue", "ebitda", "numberOfAnalystOpinions",
             "targetMeanPrice", "recommendationKey", "trailingEps", "forwardEps", "mostRecentQuarter", "earningsTimestamp", "earningsTimestampStart",
             "earningsTimestampEnd", "isEarningsDateEstimate", "fullTimeEmployees", "impliedSharesOutstanding", "currentPrice",
             "sharesShortPreviousMonthDate")


def value_at_close(info: dict, last_close):
    """Company value at the last close: every share class times that close. Yahoo's own figure moves with the live price."""
    shares = info.get("impliedSharesOutstanding")
    if not shares and info.get("marketCap") and info.get("currentPrice"):
        shares = info["marketCap"] / info["currentPrice"]
    if not shares or not last_close:
        return None
    return {"shares": round(shares), "value": round(shares * last_close)}


def _iso(x):
    if isinstance(x, (dt.datetime, dt.date, pd.Timestamp)):
        return pd.Timestamp(x).strftime("%Y-%m-%d")
    return x if isinstance(x, (int, float, str, bool)) or x is None else str(x)


def yahoo_profile(sym: str, errors: list) -> dict:
    import yfinance as yf
    t, out = yf.Ticker(sym), {}
    try:
        info = t.info or {}
        out["info"] = {k: info[k] for k in INFO_KEYS if isinstance(info.get(k), (int, float, str, bool))}
    except Exception as e:
        errors.append(f"yahoo info {sym}: {type(e).__name__}")
    try:
        cal = t.calendar or {}
        out["calendar"] = {k: ([_iso(v) for v in val] if isinstance(val, (list, tuple)) else _iso(val)) for k, val in cal.items()}
    except Exception as e:
        errors.append(f"yahoo calendar {sym}: {type(e).__name__}")
    try:
        h = t.institutional_holders
        if h is not None and len(h):
            out["holders"] = [{"name": str(r.get("Holder")), "pct": _r(r.get("pctHeld") * 100 if r.get("pctHeld") is not None else None), "shares": _r(r.get("Shares"), 0),
                               "date": _iso(r.get("Date Reported"))} for _, r in h.head(10).iterrows()]
    except Exception as e:
        errors.append(f"yahoo holders {sym}: {type(e).__name__}")
    return out


def yahoo_info(sym: str, keys: tuple, errors: list) -> dict:
    """A few fields of Yahoo's summary for one symbol; an empty dict when the call fails."""
    import yfinance as yf
    try:
        info = yf.Ticker(sym).info or {}
        def keep(k, v):            # numbers; true/false only for Yahoo's "is…" flags, so a stray boolean never passes for 1 or 0
            return isinstance(v, bool) if k.startswith("is") else isinstance(v, (int, float)) and not isinstance(v, bool)
        return {k: info[k] for k in keys if keep(k, info.get(k))}
    except Exception as e:
        errors.append(f"yahoo info {sym}: {type(e).__name__}")
        return {}


def asset_record(u: dict, df: pd.DataFrame, basket_w: pd.Series, worst, peak: dt.date, today: dt.date, quarter_start: dt.date, year_start: dt.date,
                 start: dt.date | None = None) -> dict:
    """One fund or stock next to the AI basket. Changes use adjusted closes, so distributions are included."""
    df = df[df.index.date < today]
    adj, close = df["Adj Close"].dropna(), df["Close"].dropna()
    divs = df["Dividends"][df["Dividends"] > 0] if "Dividends" in df else pd.Series(dtype=float)
    pend, est = pending_distribution(df) if "Dividends" in df else None, None
    if pend and len(close[close.index < pend[0]]):
        ex, amount = pend
        adj = adj.copy()
        adj[adj.index < ex] = adj[adj.index < ex] * (1 - amount / float(close[close.index < ex].iloc[-1]))
        divs = pd.concat([divs, pd.Series([amount], index=[ex])])
        est = [ex.strftime("%Y-%m-%d"), _r(amount, 4)]
    w = weekly_returns(adj)
    s52, s104 = rel_stats(w, basket_w, 52), rel_stats(w, basket_w, 104)
    rec = {"id": u["id"], "sym": u["sym"], "name": u["name"], "grp": u["grp"], "ccy": u["ccy"], "last": _r(close.iloc[-1], 4),
           "last_date": close.index[-1].strftime("%Y-%m-%d"), "first_date": close.index[0].strftime("%Y-%m-%d"),
           "ch": window_changes(adj, quarter_start, year_start), "ma200": vs_ma200(adj), "yld": trailing_yield(divs, float(close.iloc[-1]), today),
           "vol": annual_vol(w), "c52": s52["corr"], "b52": s52["beta"], "c104": s104["corr"], "b104": s104["beta"],
           "worst": avg_in_weeks(w, worst), "pk": change_since(adj, peak), "so": change_since(adj, start) if start else None}
    hl = high_low(adj)
    rec["dd"], rec["hi_date"] = hl["from_hi"], hl["hi_date"]
    ws = worst_stats(w, worst)
    rec["worst_med"], rec["worst_dn"], rec["worst_n"] = (ws["med"], ws["down"], ws["n"]) if ws else (None, None, 0)
    if est:
        rec["est_div"] = est
    rec["ch"]["so"] = rec["so"]
    rec["weekly"] = weekly(adj)       # every asset: the page can then measure a period that starts on any date
    if u["paths"]:
        rec["daily"] = daily_tail(adj, 70)
    return rec


def evc_detail(df: pd.DataFrame, today: dt.date) -> dict:
    """Price facts for the company panel: 52-week range, volume, dividends and a year of closes."""
    df = df[df.index.date < today]
    close, vol = df["Close"].dropna(), df["Volume"].dropna()
    divs = df["Dividends"][df["Dividends"] > 0]
    hl = high_low(close)
    return {"hi52": hl["hi"], "hi52_date": hl["hi_date"], "lo52": hl["lo"], "lo52_date": hl["lo_date"], "from_hi": hl["from_hi"],
            "vol20": _r(vol.iloc[-20:].mean(), 0), "vol60": _r(vol.iloc[-60:].mean(), 0), "prev": _r(close.iloc[-2], 4),
            "divs": [[d.strftime("%Y-%m-%d"), _r(v, 4)] for d, v in divs.iloc[-8:].items()],
            "close260": [[d.strftime("%Y-%m-%d"), _r(v, 4)] for d, v in close.iloc[-260:].items()]}
