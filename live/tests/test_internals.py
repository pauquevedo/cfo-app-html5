"""Market internals next to the traffic light: fast breadth, volatility term structure, risk against defensives,
bond volatility and the dollar effect on a world index."""
import datetime as dt
import math

import pandas as pd

from live import internals as I
from live import reentry as R


def _daily(values, end="2026-12-08"):
    idx = pd.bdate_range(end=end, periods=len(values))
    return pd.Series(values, index=idx, dtype=float)


def test_basket_level_is_an_equal_weight_index_rebalanced_daily():
    lvl = I.basket_level({"A": _daily([100, 110, 121]), "B": _daily([100, 100, 100])})
    assert list(lvl.round(4)) == [100.0, 105.0, 110.25]


def test_basket_level_counts_a_closed_market_as_no_change():
    a = pd.Series([100.0, 110.0, 121.0], index=pd.to_datetime(["2026-12-02", "2026-12-03", "2026-12-04"]))
    b = pd.Series([100.0, 120.0], index=pd.to_datetime(["2026-12-02", "2026-12-04"]))
    assert list(I.basket_level({"A": a, "B": b}).round(4)) == [100.0, 105.0, 120.75]


def test_breadth_by_layer_at_three_speeds_and_near_the_low():
    up, down = _daily(list(range(1, 261))), _daily(list(range(260, 0, -1)))
    closes = {"A": up, "B": up * 2, "C": down, "D": down * 3, "E": down * 5}
    b = I.breadth(closes, {"A": "chips", "B": "chips", "C": "chips", "D": "energy", "E": "energy"})
    assert b["all"] == {"n": 5, "a20": 40.0, "a50": 40.0, "a200": 40.0, "low10": 60.0}
    assert b["chips"]["n"] == 3 and b["chips"]["a50"] == 66.7 and b["chips"]["low10"] == 33.3
    assert b["energy"] == {"n": 2, "a20": 0.0, "a50": 0.0, "a200": 0.0, "low10": 100.0}


def test_breadth_leaves_a_young_stock_out_of_the_averages_it_cannot_have():
    b = I.breadth({"OLD": _daily(list(range(1, 261))), "NEW": _daily(list(range(1, 31)))}, {"OLD": "chips", "NEW": "chips"})["all"]
    assert b == {"n": 2, "a20": 100.0, "a50": 100.0, "a200": 100.0, "low10": 0.0}


def test_near_the_low_means_within_10_per_cent_of_the_52_week_low():
    closes = {"AT": _daily([50.0] * 100 + [44.0]), "EDGE": _daily([50.0] * 99 + [40.0, 44.0]), "FAR": _daily([50.0] * 99 + [40.0, 44.1])}
    assert I.breadth(closes, {k: "chips" for k in closes})["all"]["low10"] == 66.7     # 44 is 10% above 40; 44.1 is not


def test_weekly_breadth_matches_the_reading_of_each_friday():
    closes = {f"S{k}": _daily([100 + 30 * math.sin(i / (9 + k)) + 0.05 * i for i in range(400)]) for k in range(6)}
    w = I.breadth_weekly(closes, dt.date(2026, 12, 9), weeks=8)
    assert len(w) == 8 and w[-1][0] == "2026-12-04" and w[0][0] == "2026-10-16"
    for day, a50, a200 in w:
        f = dt.date.fromisoformat(day)
        assert a50 == R.share_above(closes, f, 50)["pct"] and a200 == R.share_above(closes, f, 200)["pct"]


def test_term_structure_flags_backwardation_and_counts_its_days():
    vix = _daily([18.0] * 70 + [23.0, 21.0] + [18.0] * 8 + [20.4] + [19.2] * 19)
    t = I.term_structure(vix, _daily([20.0] * 100))
    assert (t["vix"], t["vix3m"], t["last"], t["date"]) == (19.2, 20.0, 0.96, "2026-12-08")
    assert t["max20"] == 1.02 and t["max20_date"] == "2026-11-11" and t["days60"] == 3 and t["backwardation"] is False
    assert len(t["d"]) == 90 and t["d"][-1] == ["2026-12-08", 0.96]


def test_term_structure_today_in_backwardation():
    assert I.term_structure(_daily([21.0] * 30), _daily([20.0] * 30))["backwardation"] is True


def test_bond_volatility_against_its_average_and_a_month_earlier():
    m = I.move_block(_daily([100.0] * 30 + [90.0] * 10))
    assert (m["last"], m["date"], m["sma20"], m["below_sma"]) == (90.0, "2026-12-08", 95.0, True)
    assert m["m30"] == 100.0 and m["chg30"] == -10.0 and len(m["d"]) == 40


def test_relative_strength_over_a_week_a_month_and_since_the_sell_off():
    num, den = _daily([100 + i for i in range(100)]), _daily([100.0] * 100)
    r = I.rel_strength("ai_xlp", num, den, num.index[-46].date())
    assert r["id"] == "ai_xlp" and r["w"] == round((199 / 194 - 1) * 100, 2) and r["m"] == round((199 / 178 - 1) * 100, 2)
    assert r["so"] == round((199 / 154 - 1) * 100, 2) and r["above50"] is True and r["vs50"] > 0
    assert r["d"][-1] == ["2026-12-08", 1.99] and len(r["d"]) == 100


def test_relative_strength_is_none_without_one_side():
    assert I.rel_strength("smh_xlp", None, _daily([1.0] * 100), dt.date(2026, 10, 6)) is None


def test_dollar_effect_on_a_world_index_and_its_cross_check():
    idx = pd.bdate_range(end="2026-12-08", periods=300)
    q = idx >= "2026-10-01"
    n = int(q.sum())
    fx = pd.Series(1.128, index=idx)
    fx[q] = [1.128 + (1.0813 - 1.128) * (i + 1) / n for i in range(n)]
    eur = pd.Series(100.0, index=idx)
    eur[q] = [100 + 0.42 * (i + 1) / n for i in range(n)]
    usd = eur * fx
    f = I.fx_block(fx, usd, eur, dt.date(2026, 10, 1))
    assert f["eurusd"]["last"] == 1.0813 and f["eurusd"]["date"] == "2026-12-08" and f["eurusd"]["q"] == round((1.0813 / 1.128 - 1) * 100, 2)
    assert f["eurusd"]["vs200"] < 0 and f["eurusd"]["m"] < 0
    assert f["world"]["eur"]["q"] == 0.42 and f["world"]["usd"]["q"] == round((100.42 * 1.0813 / (100 * 1.128) - 1) * 100, 2)
    assert f["world"]["cushion_q"] == round(f["world"]["eur"]["q"] - f["world"]["usd"]["q"], 2)
    assert abs(f["world"]["check"]) <= 0.02 and f["world"]["eur"]["dd"] == 0.0


def test_dollar_effect_flags_a_gap_the_exchange_rate_does_not_explain():
    idx = pd.bdate_range(end="2026-12-08", periods=300)
    fx, eur = pd.Series(1.10, index=idx), pd.Series(100.0, index=idx)
    usd = eur * fx
    usd.iloc[-1] *= 0.95                                         # dollar index 5% lower with the euro unchanged
    assert abs(I.fx_block(fx, usd, eur, dt.date(2026, 10, 1))["world"]["check"]) > 4


def test_build_keeps_going_when_a_series_is_missing():
    closes = {f"S{k}": _daily([100 + 30 * math.sin(i / (9 + k)) + 0.05 * i for i in range(400)]) for k in range(6)}
    series = {"vix": _daily([18.0] * 100), "vix3m": None, "move": None, "xlp": _daily([50.0] * 400), "smh": None, "rsp": _daily([10.0] * 400), "spy": _daily([20.0] * 400)}
    out = I.build(closes, {k: "chips" for k in closes}, series, dt.date(2026, 10, 6), dt.date(2026, 12, 9))
    assert out["breadth"]["all"]["n"] == 6 and out["term"] is None and out["move"] is None
    assert [r["id"] for r in out["rs"]] == ["ai_xlp", "rsp_spy"] and out["asof"] == "2026-12-08" and len(out["breadth_w"]) == 52


def test_dollar_effect_is_measured_to_the_last_day_all_three_series_share():
    idx = pd.bdate_range(end="2026-12-08", periods=300)
    fx = pd.Series([1.10 - 0.0001 * i for i in range(300)], index=idx)
    eur_full = pd.Series([100 + 0.05 * i for i in range(300)], index=idx)
    eur_full.iloc[-1] *= 1.03                                    # a 3% day in the euro fund that the price source has not delivered yet
    usd = eur_full * fx
    eur = eur_full.iloc[:-1]                                     # the euro fund stops one session earlier
    f = I.fx_block(fx, usd, eur, dt.date(2026, 10, 1))
    w = f["world"]
    assert w["date"] == "2026-12-07" and abs(w["check"]) <= 0.02
    q0 = idx[idx < pd.Timestamp("2026-10-01")][-1]
    assert w["usd"]["q"] == round((usd.iloc[-2] / usd[q0] - 1) * 100, 2) and w["fx_q"] == round((fx.iloc[-2] / fx[q0] - 1) * 100, 2)
    assert f["eurusd"]["date"] == "2026-12-08" and f["eurusd"]["last"] == round(float(fx.iloc[-1]), 4)      # the rate itself stays at its latest
