"""Re-entry traffic light: five rule-based signals, read once a week on the weekly close.

Each light has a status (green, amber, red, or None when an input is missing), the readings behind it and the clauses
of its rule that held. The rules are applied to the readings as they are shown, already rounded, so a figure on the
page never contradicts its light. A week is read once: when all its inputs are in, its row is locked in the history
file and never recalculated.

Rules version 1. The thresholds come from the specification; they have not been tested against history.
"""
from __future__ import annotations

import datetime as dt
import json
import math
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

import pandas as pd

RULES = 1
LIGHTS = ("broad", "credit", "rates", "turn", "cash")
# Daily inputs that must reach Friday before a week is final.
DAILY = ("world_eur", "spy", "rsp", "xlp", "hy", "ccc", "y10", "move", "vix", "vix3m", "estr", "xeon")


def _r(x, n=2):
    return None if x is None or (isinstance(x, float) and (math.isnan(x) or math.isinf(x))) else round(float(x), n)


def _bp(a, b):
    """a minus b in whole basis points (both in per cent)."""
    return None if a is None or b is None else int(round((a - b) * 100))


def _iso(d):
    return pd.Timestamp(d).strftime("%Y-%m-%d")


def _upto(s, day):
    if s is None:
        return None
    s = s.dropna()
    return s[s.index <= pd.Timestamp(day)]


# ---------- which week is read, and when it is final ----------
def week_friday(today: dt.date) -> dt.date:
    """The Friday of the last week that ended before the run day."""
    d = today - dt.timedelta(days=1)
    while d.weekday() != 4:
        d -= dt.timedelta(days=1)
    return d


def week_close(s, friday: dt.date):
    """(date, value) of the last observation inside the week that ends on `friday`, or None."""
    t = _upto(s, friday)
    if t is None:
        return None
    t = t[t.index >= pd.Timestamp(friday - dt.timedelta(days=4))]
    return (_iso(t.index[-1]), float(t.iloc[-1])) if len(t) else None


# Inputs that trade, or are published, on the same days. When none of a calendar has a value dated on the Friday,
# that Friday was a holiday for it and its week ended on its last session. "+" names a second calendar whose members
# count as witnesses: on a public holiday that closes Amsterdam or stops the euro overnight rate, Frankfurt is closed too.
CALENDARS = {"us_shares": ("spy", "rsp", "xlp", "vix", "vix3m"), "us_bonds": ("hy", "ccc", "y10", "move"),
             "frankfurt": ("world_eur", "xeon", "fund:EUDV", "fund:SXXP", "fund:EGOV"), "amsterdam": ("fund:TDIV", "fund:EGOVS", "+frankfurt"),
             "euro_rate": ("estr", "+frankfurt")}
SETTLE_DAYS = 4          # Tuesday: by then every value that exists for the Friday has been published
FRESH_SHARE = 0.9        # of the basket's stocks must have a close in the last three sessions of the week


def _last_day(s):
    s = None if s is None else s.dropna()
    return s.index[-1].date() if s is not None and len(s) else None


def _watched(d: dict) -> dict:
    """The daily series a week waits for: the twelve named inputs and the funds of light five (RSP is already named)."""
    out = {k: d[k] for k in DAILY if k in d}
    for sid, s in (d.get("sleeves") or {}).items():
        if sid != "RSP":
            out["fund:" + sid] = s
    return out


def _closed_on_friday(k: str, series: dict, friday: dt.date) -> bool:
    """True when the input has values in the week but its calendar shows no value at all dated on the Friday.

    It takes two series with values in that week to say so: one series that stops early is late, not on holiday."""
    cal = next((m for m in CALENDARS.values() if k in m), None)
    if cal is None:
        return False
    names = []
    for m in cal:
        names += list(CALENDARS[m[1:]]) if m.startswith("+") else [m]
    monday, fri = pd.Timestamp(friday - dt.timedelta(days=4)), pd.Timestamp(friday)
    here = {m: series[m].dropna() for m in names if series.get(m) is not None}
    in_week = [m for m, s in here.items() if len(s[(s.index >= monday) & (s.index <= fri)])]
    on_friday = [m for m, s in here.items() if fri in s.index]
    return k in in_week and not on_friday and len(in_week) >= 2


def finality(d: dict, friday: dt.date, today: dt.date, grace: int = 6):
    """(final, pending). A week is final once each input it waits for has its closing value of that week.

    That is a value dated on or after the Friday or, from Tuesday on, the last session of a week whose Friday was a
    holiday for that input's market. The stocks of the basket count as in when nine in ten of them have a close in the
    last three sessions of the week. After `grace` days the week is locked with whatever is in, and what is still
    missing stays listed.
    """
    series, pending = _watched(d), []
    settled = (today - friday).days >= SETTLE_DAYS
    for k, s in series.items():
        last = _last_day(s)
        if last is not None and last >= friday:
            continue
        if settled and _closed_on_friday(k, series, friday):
            continue
        pending.append(k)
    closes = d.get("closes") or {}
    if closes:
        floor = friday - dt.timedelta(days=2)
        fresh = sum(1 for s in closes.values() if (_last_day(s) or dt.date.min) >= floor)
        if fresh < FRESH_SHARE * len(closes):
            pending.append("stocks")
    return (not pending or (today - friday).days >= grace), pending


def short_weeks(d: dict, friday: dt.date) -> dict:
    """{input: day} for the inputs whose last value of the week is dated before the Friday (a holiday, or a value that never came)."""
    out = {}
    for k, s in _watched(d).items():
        c = week_close(s, friday)
        if c and c[0] < friday.isoformat():
            out[k] = c[0]
    return out


# ---------- the five rules ----------
def light_broad(dd_world, rotation, erp=None, erp_median=None):
    """Broad market discount. Green: world index (in euros) 10% or more below its 52-week high, or the equity risk
    premium at or above its long-run median (only when that reference is on file). Amber: 5% to 10% below, or money
    rotating from the largest stocks to the average one. Red: neither."""
    if dd_world is None or rotation is None:
        return None, {}
    premium = None if erp is None or erp_median is None else bool(erp >= erp_median)
    legs = {"discount": bool(dd_world <= -10), "premium": premium, "pullback": bool(-10 < dd_world <= -5), "rotation": bool(rotation)}
    status = "green" if legs["discount"] or premium else "amber" if legs["pullback"] or legs["rotation"] else "red"
    return status, legs


def light_credit(now, prev):
    """Credit contagion, from the last two weekly closes. Green, contained: high-yield spread below 4.5% and the CCC
    spread 100 bp or more under its 90-day peak at both closes. Green, capitulation: a high-yield peak of 6% or more
    with the spread 50 bp or more under it at both closes. Red: spread at 5% or more without that. Amber: the rest."""
    need = ("hy", "hy_peak", "ccc", "ccc_peak")
    if any(w is None or any(w.get(k) is None for k in need) for w in (now, prev)):
        return None, {}

    def contained(w):
        return w["hy"] < 4.5 and _bp(w["ccc_peak"], w["ccc"]) >= 100

    def washed(w):
        return w["hy_peak"] >= 6.0 and _bp(w["hy_peak"], w["hy"]) >= 50
    legs = {"contained": bool(contained(now) and contained(prev)), "capitulation": bool(washed(now) and washed(prev)), "stress": bool(now["hy"] >= 5.0)}
    status = "green" if legs["contained"] or legs["capitulation"] else "red" if legs["stress"] else "amber"
    return status, legs


def light_rates(highs, y10, peak, new_high, move, move_sma20):
    """Rates and bond volatility. Red: the 10-year yield set a 90-day high in the week, or bond volatility (MOVE) is
    above 120 and above its 20-session average. Green: two lower weekly highs in a row, the yield 15 bp or more under
    its 90-day high, and MOVE under its 20-session average. Amber: the rest."""
    if y10 is None or peak is None or new_high is None:
        return None, {}
    lower = None if len(highs) < 3 or any(h is None for h in highs) else bool(highs[2] < highs[1] < highs[0])
    known = move is not None and move_sma20 is not None
    legs = {"lower_highs": lower, "below_peak": bool(_bp(peak, y10) >= 15), "calm": bool(move < move_sma20) if known else None,
            "new_high": bool(new_high), "storm": bool(move > 120 and move > move_sma20) if known else None}
    status = "red" if legs["new_high"] or legs["storm"] else "green" if lower and legs["below_peak"] and legs["calm"] else "amber"
    return status, legs


def light_turn(b50, vs20, vs50, low60, spike):
    """Capitulation and technical turn in AI. Green: more than 40% of the basket above its 50-session average and the
    basket-to-staples ratio above its 20- and 50-session averages. Red: the ratio set a 60-session low in the week,
    fewer than 25% are above their average, and volatility showed no panic spike in the last 20 sessions. Amber: the rest."""
    if any(x is None for x in (b50, vs20, vs50, low60, spike)):
        return None, {}
    legs = {"breadth": bool(b50 > 40), "trend": bool(vs20 > 0 and vs50 > 0), "new_low": bool(low60), "thin": bool(b50 < 25), "spike": bool(spike)}
    status = "green" if legs["breadth"] and legs["trend"] else "red" if legs["new_low"] and legs["thin"] and not legs["spike"] else "amber"
    return status, legs


def light_cash(real, n):
    """Real cash drag and low-correlation funds. Red: no fund qualifies. Green: euro cash loses more than 1 point a
    year to inflation and at least two funds qualify. Amber: the rest."""
    if real is None or n is None:
        return None, {}
    legs = {"drag": bool(real < -1.0), "n": int(n)}
    status = "red" if n == 0 else "green" if legs["drag"] and n >= 2 else "amber"
    return status, legs


def sleeve_ok(c52, above50, r30, cash30) -> bool:
    """A fund qualifies when it has moved little with AI over a year, trades above its 50-session average and has
    beaten the money-market fund over 21 sessions."""
    return bool(c52 is not None and c52 < 0.45 and above50 and r30 is not None and cash30 is not None and r30 > cash30)


# ---------- readings ----------
def drawdown(s, friday: dt.date, days: int = 365):
    """Distance of the weekly close from the highest close of the last 52 weeks, in per cent, and the day of that high."""
    t = _upto(s, friday)
    if t is None:
        return None
    t = t[t.index > pd.Timestamp(friday) - pd.Timedelta(days=days)]
    if not len(t):
        return None
    hi = t.idxmax()
    return {"dd": _r((t.iloc[-1] / t[hi] - 1) * 100), "hi_date": _iso(hi)}


def peak90(s, friday: dt.date, days: int = 90):
    """(value, date) of the highest observation in the 90 days to the weekly close."""
    t = _upto(s, friday)
    if t is None:
        return None
    t = t[t.index > pd.Timestamp(friday) - pd.Timedelta(days=days)]
    if not len(t):
        return None
    hi = t.idxmax()
    return _r(t[hi]), _iso(hi)


def weekly_highs(s, friday: dt.date, n: int = 3) -> list:
    """Highest observation of each of the last n weeks, oldest first."""
    out = []
    for k in range(n - 1, -1, -1):
        end = friday - dt.timedelta(days=7 * k)
        t = _upto(s, end)
        t = None if t is None else t[t.index >= pd.Timestamp(end - dt.timedelta(days=4))]
        out.append(_r(t.max()) if t is not None and len(t) else None)
    return out


def new_high(s, friday: dt.date, days: int = 90):
    """True when the week set a value above everything earlier in the 90-day window. A tie is not a new high."""
    t = _upto(s, friday)
    if t is None:
        return None
    t = t[t.index > pd.Timestamp(friday) - pd.Timedelta(days=days)]
    cut = pd.Timestamp(friday - dt.timedelta(days=4))
    week, prior = t[t.index >= cut], t[t.index < cut]
    if not len(week):
        return None
    return bool(len(prior) and week.max() > prior.max())


def share_above(closes: dict, friday: dt.date, n: int):
    """Share of the stocks whose last close up to the weekly close is above the average of their last n closes."""
    above = tot = 0
    for s in closes.values():
        t = _upto(s, friday)
        if t is None or len(t) < n:
            continue
        tot += 1
        above += bool(t.iloc[-1] > t.iloc[-n:].mean())
    return {"pct": _r(100 * above / tot, 1), "above": int(above), "n": int(tot)} if tot else None


def ratio_series(num, den):
    """num / den on the denominator's sessions; the numerator carries its last value over days it did not trade."""
    num, den = num.dropna(), den.dropna()
    return (num.reindex(num.index.union(den.index)).ffill().reindex(den.index) / den).dropna()


def ratio_reading(num, den, friday: dt.date):
    """A ratio against its 20- and 50-session averages, and whether the week set a low for the last 60 sessions."""
    if num is None or den is None:
        return None
    r = _upto(ratio_series(num, den), friday)
    if len(r) < 50:
        return None
    win, cut = r.iloc[-60:], pd.Timestamp(friday - dt.timedelta(days=4))
    week, prior = win[win.index >= cut], win[win.index < cut]
    return {"vs20": _r((r.iloc[-1] / r.iloc[-20:].mean() - 1) * 100), "vs50": _r((r.iloc[-1] / r.iloc[-50:].mean() - 1) * 100),
            "low60": bool(len(week) and len(prior) and week.min() < prior.min())}


def backwardation(vix, vix3m, friday: dt.date, n: int = 20):
    """VIX over three-month VIX in the last n sessions. A close above 1.00 means near-term fear above longer-term fear."""
    if vix is None or vix3m is None:
        return None
    j = pd.concat([vix, vix3m], axis=1, join="inner").dropna()
    r = _upto(j.iloc[:, 0] / j.iloc[:, 1], friday)
    if not len(r):
        return None
    t = r.iloc[-n:].round(2)
    return {"last": float(t.iloc[-1]), "max": float(t.max()), "max_date": _iso(t.idxmax()), "spike": bool((t > 1.0).any())}


def ret_sessions(s, friday: dt.date, n: int = 21):
    """Change in per cent over the last n sessions up to the weekly close."""
    t = _upto(s, friday)
    if t is None or len(t) <= n:
        return None
    return _r((t.iloc[-1] / t.iloc[-1 - n] - 1) * 100)


def rotation(rsp, spy, friday: dt.date):
    """Money moving from the largest stocks to the average one: the equal-weight index above its 50-session average
    against the cap-weighted one, and ahead of it over 21 sessions."""
    a, b = _upto(rsp, friday), _upto(spy, friday)
    if a is None or b is None:
        return None
    j = pd.concat([a, b], axis=1, join="inner").dropna()
    r1, r2 = ret_sessions(a, friday), ret_sessions(b, friday)
    if len(j) < 50 or r1 is None or r2 is None:
        return None
    ratio = j.iloc[:, 0] / j.iloc[:, 1]
    above = bool(ratio.iloc[-1] > ratio.iloc[-50:].mean())
    return {"above50": above, "rsp30": r1, "spy30": r2, "edge": _r(r1 - r2), "on": bool(above and r1 > r2)}


def hicp_known(hicp, friday: dt.date, lag: int = 20):
    """(month, value) of the inflation rate that was out on a past Friday: month M is taken as published on day `lag` of M+1."""
    if hicp is None:
        return None
    h = hicp.dropna()
    out = h[(h.index + pd.DateOffset(months=1) + pd.Timedelta(days=lag - 1)) <= pd.Timestamp(friday)]
    return (out.index[-1].strftime("%Y-%m"), float(out.iloc[-1])) if len(out) else None


def sleeve_reading(s, basket_w, xeon, friday: dt.date):
    from live.extra import rel_stats, weekly_returns
    t = _upto(s, friday)
    if t is None or len(t) < 60 or basket_w is None:
        return None
    c52 = rel_stats(weekly_returns(t), basket_w[basket_w.index <= pd.Timestamp(friday)], 52)["corr"]
    c52 = None if c52 is None else c52 + 0.0          # -0.0 reads badly
    above = bool(t.iloc[-1] > t.iloc[-50:].mean())
    r30, cash = ret_sessions(t, friday), ret_sessions(xeon, friday)
    return {"c52": c52, "above50": above, "r30": r30, "cash30": cash, "edge": _r(r30 - cash) if r30 is not None and cash is not None else None,
            "ok": sleeve_ok(c52, above, r30, cash)}


# ---------- one week ----------
def evaluate(d: dict, friday: dt.date, rebuilt: bool = False) -> dict:
    """The row of one week: status, rule clauses and readings of each light, from series cut at the weekly close.

    d holds daily series (world_eur, spy, rsp, xlp, basket, hy, ccc, y10, tips10, move, vix, vix3m, estr, xeon), the
    monthly euro-area inflation rate (hicp), the weekly returns of the basket (basket_w), the closes of its stocks
    (closes), the low-correlation funds (sleeves) and, for the latest week only, the trailing P/E of the S&P 500 fund
    with its unadjusted closes (spy_pe, spy_close). A missing input blanks the light that needs it and no other.
    """
    g, wk = d.get, dt.timedelta(days=7)
    ends = [e[0] for e in (week_close(g(k), friday) for k in DAILY) if e]
    row = {"week": friday.isoformat(), "end": max(ends) if ends else friday.isoformat(), "rules": RULES, "s": {}, "legs": {}, "r": {}, "sleeves": []}

    def put(key, res, readings):
        row["s"][key], row["legs"][key], row["r"][key] = res[0], res[1], readings

    # 1 broad market discount
    dw, ds, rot, y10c = drawdown(g("world_eur"), friday), drawdown(g("spy"), friday), rotation(g("rsp"), g("spy"), friday), week_close(g("y10"), friday)
    pe = ey = erp = None
    if not rebuilt and g("spy_pe") and g("spy_close") is not None:
        c = g("spy_close").dropna()          # the P/E is quoted at the latest close: scale it back to the weekly close
        fri = _upto(c, friday)
        if len(c) and len(fri):
            pe = _r(g("spy_pe") * fri.iloc[-1] / c.iloc[-1])
            ey = _r(100 / pe)
            erp = _r(ey - y10c[1]) if y10c else None
    # The premium leg compares like with like: the reference's own premium against its own 10-year median, both on the
    # same earnings basis (the live figure above uses Yahoo's trailing P/E, which has no history to take a median of).
    ref = g("erp_ref") or {}
    # Only a reference dated in the 100 days up to the week counts, and never in a rebuilt week: when a past week is
    # read again, the reference on file was not known at that weekly close.
    fresh = not rebuilt and bool(ref.get("date")) and 0 <= (friday - dt.date.fromisoformat(ref["date"])).days <= 100
    med = ref.get("median") if fresh else None
    now = ref.get("now") if fresh else None
    put("broad", light_broad(dw["dd"] if dw else None, rot["on"] if rot else None, now, med if now is not None else None),
        {"dd_world": dw and dw["dd"], "hi_world": dw and dw["hi_date"], "dd_spx": ds and ds["dd"], "hi_spx": ds and ds["hi_date"],
         "rotation": rot and rot["on"], "rsp_above50": rot and rot["above50"], "rsp30": rot and rot["rsp30"], "spy30": rot and rot["spy30"],
         "edge": rot and rot["edge"], "pe": pe, "ey": ey, "erp": erp, "erp_median": med if now is not None else None,
         "erp_ref_now": now if med is not None else None, "erp_ref_date": ref.get("date") if fresh and now is not None and med is not None else None})

    # 2 credit contagion
    def credit_week(f):
        hy, ccc, ph, pc = week_close(g("hy"), f), week_close(g("ccc"), f), peak90(g("hy"), f), peak90(g("ccc"), f)
        if not (hy and ccc and ph and pc):
            return None
        return {"hy": _r(hy[1]), "hy_peak": ph[0], "hy_peak_date": ph[1], "ccc": _r(ccc[1]), "ccc_peak": pc[0], "ccc_peak_date": pc[1]}
    now, prev = credit_week(friday), credit_week(friday - wk)
    n_, p_ = now or {}, prev or {}
    put("credit", light_credit(now, prev),
        {"hy": n_.get("hy"), "hy_prev": p_.get("hy"), "hy_peak": n_.get("hy_peak"), "hy_peak_date": n_.get("hy_peak_date"), "hy_gap": _bp(n_.get("hy_peak"), n_.get("hy")),
         "ccc": n_.get("ccc"), "ccc_prev": p_.get("ccc"), "ccc_peak": n_.get("ccc_peak"), "ccc_peak_date": n_.get("ccc_peak_date"),
         "ccc_gap": _bp(n_.get("ccc_peak"), n_.get("ccc")), "ccc_gap_prev": _bp(p_.get("ccc_peak"), p_.get("ccc"))})

    # 3 rates and bond volatility
    y, pk, mc, mt, real10 = g("y10"), peak90(g("y10"), friday), week_close(g("move"), friday), _upto(g("move"), friday), week_close(g("tips10"), friday)
    highs = weekly_highs(y, friday) if y is not None else [None, None, None]
    y10 = _r(y10c[1]) if y10c else None
    move = _r(mc[1]) if mc else None
    sma = _r(mt.iloc[-20:].mean()) if mt is not None and len(mt) >= 20 else None
    put("rates", light_rates(highs, y10, pk[0] if pk else None, new_high(y, friday), move, sma),
        {"y10": y10, "peak": pk and pk[0], "peak_date": pk and pk[1], "gap": _bp(pk[0] if pk else None, y10), "highs": highs, "new_high": new_high(y, friday),
         "move": move, "move_sma20": sma, "real10": _r(real10[1]) if real10 else None})

    # 4 capitulation and technical turn
    sh, rr, bw = share_above(g("closes") or {}, friday, 50), ratio_reading(g("basket"), g("xlp"), friday), backwardation(g("vix"), g("vix3m"), friday)
    put("turn", light_turn(sh["pct"] if sh else None, rr["vs20"] if rr else None, rr["vs50"] if rr else None, rr["low60"] if rr else None, bw["spike"] if bw else None),
        {"b50": sh and sh["pct"], "above": sh and sh["above"], "n": sh and sh["n"], "vs20": rr and rr["vs20"], "vs50": rr and rr["vs50"], "low60": rr and rr["low60"],
         "term": bw and bw["last"], "term_max": bw and bw["max"], "term_max_date": bw and bw["max_date"], "spike": bw and bw["spike"]})

    # 5 real cash drag and low-correlation funds
    e, hicp = _upto(g("estr"), friday), g("hicp")
    known = hicp_known(hicp, friday) if rebuilt else ((hicp.dropna().index[-1].strftime("%Y-%m"), float(hicp.dropna().iloc[-1])) if hicp is not None and len(hicp.dropna()) else None)
    estr = _r(e.iloc[-1], 3) if e is not None and len(e) else None
    shown = _r(known[1]) if known else None                 # inflation as the page prints it, two decimals
    real = None
    if estr is not None and shown is not None:               # decimal arithmetic: 2.445 - 4.03 is -1.585 and reads -1.59
        real = float((Decimal(str(estr)) - Decimal(str(shown))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    for sid, s in (g("sleeves") or {}).items():
        sr = sleeve_reading(s, g("basket_w"), g("xeon"), friday)
        if sr:
            row["sleeves"].append(dict({"id": sid}, **sr))
    n_ok = sum(1 for s in row["sleeves"] if s["ok"]) if row["sleeves"] else None
    put("cash", light_cash(real, n_ok), {"estr": estr, "hicp": shown, "hicp_month": known[0] if known else None, "real": real,
                                         "n": n_ok, "of": len(row["sleeves"])})
    return row


# ---------- the weekly lock and the history file ----------
def update_history(history: list, row: dict) -> list:
    """Add a week, or replace its provisional row. A final row is never replaced."""
    old = next((h for h in history if h["week"] == row["week"]), None)
    out = [h for h in history if h["week"] != row["week"]]
    out.append(old if old and old.get("final") else row)
    return sorted(out, key=lambda h: h["week"])


def weeks_same(history: list, key: str) -> int:
    """How many weeks in a row, counting back from the newest, the light has shown its current status."""
    n, cur, last = 0, None, None
    for h in reversed(history):
        st, d = h["s"].get(key), dt.date.fromisoformat(h["week"])
        if n == 0:
            if st is None:
                return 0
            cur, n, last = st, 1, d
        elif st == cur and (last - d).days == 7:
            n, last = n + 1, d
        else:
            break
    return n


def backfill(d: dict, friday: dt.date, weeks: int = 26, history: list | None = None, today: dt.date | None = None) -> list:
    """Rows for the weeks before `friday` that are not on file, rebuilt from today's data and flagged as such.

    A week left provisional by a missed run is rebuilt and locked too. Weeks already final are left alone.
    """
    out = list(history or [])
    for k in range(weeks, 0, -1):
        f = friday - dt.timedelta(days=7 * k)
        old = next((h for h in out if h["week"] == f.isoformat()), None)
        if old and old.get("final"):
            continue
        row = dict(evaluate(d, f, rebuilt=True), final=True, rebuilt=True)
        if today is not None:
            row["read"] = today.isoformat()                  # the day this past week was rebuilt
        out = [h for h in out if h["week"] != row["week"]] + [row]
    return sorted(out, key=lambda h: h["week"])


def block(row: dict, history: list, final: bool, pending: list, asof: dt.date, weeks: int = 26) -> dict:
    """What the page reads: the latest week's lights, how long each has shown its colour, and a compact history."""
    sig = [{"id": k, "status": row["s"].get(k), "weeks": weeks_same(history, k), "legs": row["legs"].get(k, {}), "r": row["r"].get(k, {})} for k in LIGHTS]
    counts = {c: sum(1 for s in sig if s["status"] == c) for c in ("green", "amber", "red")}
    counts["none"] = sum(1 for s in sig if s["status"] is None)
    c = row["r"].get("cash", {})
    shown = history[-weeks:]
    rebuilt = [h.get("read") for h in shown if h.get("rebuilt") and h.get("read")]
    return {"asof": asof.isoformat(), "week": row["week"], "week_ending": row["end"], "final": bool(final), "pending": list(pending), "rules": RULES,
            "short": dict(row.get("short") or {}), "rebuilt_on": max(rebuilt) if rebuilt else None,
            "span": len(history), "signals": sig, "counts": counts, "cash": {k: c.get(k) for k in ("estr", "hicp", "hicp_month", "real")}, "sleeves": row.get("sleeves", []),
            "history": [[h["week"], 1 if h.get("final") else 0, 1 if h.get("rebuilt") else 0] + [(h["s"].get(k) or "")[:1] for k in LIGHTS] for h in history[-weeks:]]}


def run(d: dict, today: dt.date, path, weeks: int = 26) -> dict:
    """Read the last complete week, lock it once its inputs are in, keep the history file and return the page's block.

    A locked week is served from the file, so later data (or revisions) cannot move a light between two weekly closes.
    """
    friday = week_friday(today)
    hist = backfill(d, friday, weeks, load_history(path), today)
    row = next((h for h in hist if h["week"] == friday.isoformat() and h.get("final")), None)
    if row is None:
        row = evaluate(d, friday)
        row["final"], row["pending"] = finality(d, friday, today)
        row["short"], row["read"] = short_weeks(d, friday), today.isoformat()
        hist = update_history(hist, row)
    save_history(path, hist)
    return block(row, hist, row["final"], row.get("pending", []), today, weeks)


def load_history(path) -> list:
    try:
        rows = json.loads(Path(path).read_text())
        return rows if isinstance(rows, list) else []
    except (OSError, ValueError):
        return []


def save_history(path, rows: list) -> None:
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(rows, separators=(",", ":"), allow_nan=False))
