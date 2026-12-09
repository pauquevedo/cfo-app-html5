"""Market internals next to the traffic light: how many AI stocks hold above their averages, whether volatility
shows panic, how risk assets fare against defensive ones, bond volatility, and what the dollar does to a world index
held from the euro area. Everything is derived from daily closes; nothing here is a forecast."""
from __future__ import annotations

import datetime as dt
import math

import pandas as pd

from live import reentry

LAYERS = ("energy", "chips", "infra", "apps")


def _r(x, n=2):
    return None if x is None or (isinstance(x, float) and (math.isnan(x) or math.isinf(x))) else round(float(x), n)


def _iso(d):
    return pd.Timestamp(d).strftime("%Y-%m-%d")


def _tail(s, n, dec=2):
    t = s.dropna().iloc[-n:]
    return [[_iso(d), _r(v, dec)] for d, v in t.items()]


def basket_level(prices: dict) -> pd.Series:
    """Equal-weight index of the basket over its whole history, rebalanced daily, 100 on the first day.
    A market that is closed counts as no change that day."""
    df = pd.DataFrame(prices).sort_index().ffill()
    r = df.pct_change(fill_method=None).mean(axis=1, skipna=True).fillna(0.0)
    r.iloc[0] = 0.0
    return 100 * (1 + r).cumprod()


def _above(closes: dict, n: int) -> pd.DataFrame:
    """For each stock and day: is the last close above the average of its last n closes? Empty until it has n closes."""
    cols = {}
    for k, s in closes.items():
        s = s.dropna()
        if len(s) >= n:
            a = (s > s.rolling(n).mean()).astype(float)
            a[s.rolling(n).mean().isna()] = float("nan")
            cols[k] = a
    return pd.DataFrame(cols).sort_index().ffill() if cols else pd.DataFrame()


def _pct(flags) -> float | None:
    v = [f for f in flags if f is not None and not (isinstance(f, float) and math.isnan(f))]
    return _r(100 * sum(1 for f in v if f) / len(v), 1) if v else None


def breadth(closes: dict, layers: dict) -> dict:
    """Share of the stocks above their 20-, 50- and 200-session averages, and within 10% of their 52-week low,
    for the whole basket and for each layer. Each stock is read at its own last close."""
    rec = {}
    for k, s in closes.items():
        s = s.dropna()
        if not len(s):
            continue
        last, year = s.iloc[-1], s[s.index > s.index[-1] - pd.Timedelta(days=365)]
        rec[k] = {n: (bool(last > s.iloc[-n:].mean()) if len(s) >= n else None) for n in (20, 50, 200)}
        rec[k]["low"] = bool(last <= year.min() * 1.10)

    def group(keys):
        keys = [k for k in keys if k in rec]
        return {"n": len(keys), "a20": _pct(rec[k][20] for k in keys), "a50": _pct(rec[k][50] for k in keys), "a200": _pct(rec[k][200] for k in keys),
                "low10": _pct(rec[k]["low"] for k in keys)}
    out = {"all": group(list(rec))}
    for L in sorted(set(layers.values()), key=lambda x: LAYERS.index(x) if x in LAYERS else 99):
        out[L] = group([k for k in rec if layers.get(k) == L])
    return out


def breadth_weekly(closes: dict, today: dt.date, weeks: int = 52) -> list:
    """[[Friday, % above the 50-session average, % above the 200-session average]] for the last complete weeks."""
    f50, f200, last = _above(closes, 50), _above(closes, 200), reentry.week_friday(today)
    out = []
    for k in range(weeks - 1, -1, -1):
        day = pd.Timestamp(last - dt.timedelta(days=7 * k))
        row = [_iso(day)]
        for f in (f50, f200):
            t = f[f.index <= day] if len(f) else f
            row.append(_pct(t.iloc[-1].tolist()) if len(t) else None)
        out.append(row)
    return out


def term_structure(vix, vix3m) -> dict | None:
    """VIX over three-month VIX. Above 1.00 (backwardation) the market pays more for protection now than for later:
    a sign of forced selling."""
    if vix is None or vix3m is None:
        return None
    j = pd.concat([vix, vix3m], axis=1, join="inner").dropna()
    if not len(j):
        return None
    r = (j.iloc[:, 0] / j.iloc[:, 1]).round(2)
    t20 = r.iloc[-20:]
    return {"vix": _r(j.iloc[-1, 0]), "vix3m": _r(j.iloc[-1, 1]), "last": float(r.iloc[-1]), "date": _iso(r.index[-1]), "backwardation": bool(r.iloc[-1] > 1.0),
            "max20": float(t20.max()), "max20_date": _iso(t20.idxmax()), "days60": int((r.iloc[-60:] > 1.0).sum()), "d": _tail(r, 90)}


def move_block(move) -> dict | None:
    """Bond-market volatility (ICE BofA MOVE): latest, its 20-session average and the level 21 sessions earlier."""
    if move is None:
        return None
    m = move.dropna()
    if len(m) < 22:
        return None
    sma = _r(m.iloc[-20:].mean())
    return {"last": _r(m.iloc[-1]), "date": _iso(m.index[-1]), "sma20": sma, "below_sma": bool(_r(m.iloc[-1]) < sma), "m30": _r(m.iloc[-22]),
            "chg30": _r(m.iloc[-1] - m.iloc[-22]), "d": _tail(m, 90)}


def rel_strength(key: str, num, den, start: dt.date | None) -> dict | None:
    """A risk-against-defensive ratio: change over 5 and 21 sessions and since the sell-off began, and its trend."""
    if num is None or den is None:
        return None
    r = reentry.ratio_series(num, den)
    if len(r) < 50:
        return None
    def chg(n):
        return _r((r.iloc[-1] / r.iloc[-1 - n] - 1) * 100) if len(r) > n else None
    so = None
    if start is not None:
        base = r[r.index <= pd.Timestamp(start)]
        so = _r((r.iloc[-1] / base.iloc[-1] - 1) * 100) if len(base) else None
    sma = r.iloc[-50:].mean()
    return {"id": key, "w": chg(5), "m": chg(21), "so": so, "above50": bool(r.iloc[-1] > sma), "vs50": _r((r.iloc[-1] / sma - 1) * 100), "d": _tail(r, 130, 4)}


def _qtd(s, quarter_start: dt.date):
    s = s.dropna()
    base = s[s.index < pd.Timestamp(quarter_start)]
    return (_r((s.iloc[-1] / base.iloc[-1] - 1) * 100), float(base.iloc[-1])) if len(base) and len(s) else (None, None)


def fx_block(eurusd, world_usd, world_eur, quarter_start: dt.date) -> dict | None:
    """The euro against the dollar, and the same world index in dollars and in euros this quarter.

    The two funds and the exchange rate are compared on the last day all three have a value (`world.date`): the price
    source delivers European funds a session later than American ones, and a comparison across different days would
    mix a market move into the currency effect. `fx_q` is the euro's change against the dollar to that day.
    `cushion_q` is the gap between the euro and the dollar return. `check` is what the exchange rate leaves
    unexplained, in points: the two funds close at different hours, so a gap of a point or so is normal and a large
    one means a data problem. `eurusd` is the rate at its own latest close.
    """
    if eurusd is None or world_usd is None or world_eur is None:
        return None
    fx, wu, we = eurusd.dropna(), world_usd.dropna(), world_eur.dropna()
    if len(fx) < 22 or not len(wu) or not len(we):
        return None
    day = min(fx.index[-1], wu.index[-1], we.index[-1])
    fxc, wuc, wec = fx[fx.index <= day], wu[wu.index <= day], we[we.index <= day]
    fq, _ = _qtd(fx, quarter_start)
    fqc, _ = _qtd(fxc, quarter_start)
    uq, _ = _qtd(wuc, quarter_start)
    eq, _ = _qtd(wec, quarter_start)

    def dd(s):
        x = reentry.drawdown(s, s.index[-1].date()) if len(s) else None
        return x and x["dd"]
    check = None
    if None not in (fqc, uq, eq):
        check = _r(((1 + eq / 100) * (1 + fqc / 100) - (1 + uq / 100)) * 100)
    return {"eurusd": {"last": _r(fx.iloc[-1], 4), "date": _iso(fx.index[-1]), "m": _r((fx.iloc[-1] / fx.iloc[-22] - 1) * 100), "q": fq,
                       "vs200": _r((fx.iloc[-1] / fx.iloc[-200:].mean() - 1) * 100) if len(fx) >= 200 else None},
            "world": {"date": _iso(day), "usd": {"q": uq, "dd": dd(wuc)}, "eur": {"q": eq, "dd": dd(wec)}, "fx_q": fqc,
                      "cushion_q": _r(eq - uq) if None not in (eq, uq) else None, "check": check}}


def build(closes: dict, layers: dict, series: dict, start: dt.date | None, today: dt.date) -> dict:
    """The internals block for the page. `series` holds vix, vix3m, move, xlp, smh, rsp and spy; any may be None."""
    g = series.get
    last = max((s.dropna().index[-1] for s in closes.values() if s is not None and len(s.dropna())), default=None)
    level = basket_level(closes) if closes else None
    rs = [rel_strength("ai_xlp", level, g("xlp"), start), rel_strength("smh_xlp", g("smh"), g("xlp"), start), rel_strength("rsp_spy", g("rsp"), g("spy"), start)]
    return {"asof": _iso(last) if last is not None else None, "breadth": breadth(closes, layers), "breadth_w": breadth_weekly(closes, today),
            "term": term_structure(g("vix"), g("vix3m")), "move": move_block(g("move")), "rs": [r for r in rs if r]}
