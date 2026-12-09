"""Re-entry traffic light: one test for each clause and each boundary of the five rules (rules version 1),
then the readings they are fed with, the weekly lock and the history file."""
import datetime as dt

import pandas as pd
import pytest

from live import reentry as R

FRI = dt.date(2026, 12, 4)


def _daily(values, end="2026-12-04"):
    idx = pd.bdate_range(end=end, periods=len(values))
    return pd.Series(values, index=idx, dtype=float)


# ---------- which week is read, and when it is final ----------
@pytest.mark.parametrize("today, friday", [("2026-12-09", "2026-12-04"), ("2026-12-05", "2026-12-04"), ("2026-12-07", "2026-12-04"),
                                           ("2026-12-11", "2026-12-04"), ("2026-12-12", "2026-12-11")])
def test_the_week_read_is_the_last_one_that_ended_before_the_run_day(today, friday):
    assert R.week_friday(dt.date.fromisoformat(today)).isoformat() == friday


def test_weekly_close_is_the_last_value_inside_that_week():
    s = _daily([1, 2, 3, 4, 5, 6, 7], end="2026-12-08")          # 30 Nov .. 8 Dec
    assert R.week_close(s, FRI) == ("2026-12-04", 5.0)


def test_weekly_close_falls_back_to_thursday_when_friday_is_missing():
    s = _daily([1, 2, 3, 4], end="2026-12-03")
    assert R.week_close(s, FRI) == ("2026-12-03", 4.0)


def test_weekly_close_is_none_when_the_series_has_nothing_in_that_week():
    s = _daily([1, 2, 3], end="2026-11-27")
    assert R.week_close(s, FRI) is None


def test_week_is_final_when_every_daily_input_reaches_friday():
    d = {"hy": _daily([1, 2]), "spy": _daily([1, 2], end="2026-12-07")}
    assert R.finality(d, FRI, dt.date(2026, 12, 8)) == (True, [])


def test_week_is_provisional_while_an_input_stops_before_friday():
    d = {"hy": _daily([1, 2], end="2026-12-03"), "spy": _daily([1, 2])}
    assert R.finality(d, FRI, dt.date(2026, 12, 5)) == (False, ["hy"])


def test_week_is_locked_after_six_days_even_with_an_input_missing():
    d = {"hy": _daily([1, 2], end="2026-12-03"), "spy": _daily([1, 2]), "move": None}
    assert R.finality(d, FRI, dt.date(2026, 12, 9)) == (False, ["hy", "move"])
    assert R.finality(d, FRI, dt.date(2026, 12, 10)) == (True, ["hy", "move"])


# ---------- light 1: broad market discount ----------
def test_broad_is_green_at_a_10_per_cent_drawdown():
    assert R.light_broad(-10.0, False)[0] == "green"


def test_broad_is_amber_just_short_of_10_per_cent():
    assert R.light_broad(-9.99, False)[0] == "amber"


def test_broad_is_amber_at_a_5_per_cent_drawdown():
    assert R.light_broad(-5.0, False)[0] == "amber"


def test_broad_is_red_near_the_high_without_rotation():
    assert R.light_broad(-4.99, False)[0] == "red"


def test_broad_is_amber_near_the_high_when_money_is_rotating():
    status, legs = R.light_broad(-1.94, True)
    assert status == "amber" and legs == {"discount": False, "premium": None, "pullback": False, "rotation": True}


def test_broad_is_green_when_the_risk_premium_reaches_its_median():
    assert R.light_broad(-1.0, False, erp=1.2, erp_median=1.2)[0] == "green"


def test_broad_ignores_the_risk_premium_without_a_reference():
    status, legs = R.light_broad(-1.0, False, erp=5.0, erp_median=None)
    assert status == "red" and legs["premium"] is None


def test_broad_has_no_reading_without_the_world_index():
    assert R.light_broad(None, True)[0] is None


# ---------- light 2: credit contagion ----------
def _wk(hy, hy_peak, ccc, ccc_peak):
    return {"hy": hy, "hy_peak": hy_peak, "ccc": ccc, "ccc_peak": ccc_peak}


def test_credit_is_green_when_contained_for_two_weekly_closes():
    status, legs = R.light_credit(_wk(4.49, 4.6, 13.17, 14.17), _wk(4.4, 4.6, 13.0, 14.17))   # 14.17 - 13.17 is 100 bp, not 99.99
    assert status == "green" and legs["contained"] is True and legs["capitulation"] is False


def test_credit_is_not_contained_at_a_spread_of_4_5():
    assert R.light_credit(_wk(4.5, 4.6, 13.0, 14.17), _wk(4.4, 4.6, 13.0, 14.17))[0] == "amber"


def test_credit_is_not_contained_when_ccc_fell_99_bp_only():
    assert R.light_credit(_wk(4.0, 4.6, 13.18, 14.17), _wk(4.0, 4.6, 13.0, 14.17))[0] == "amber"


def test_credit_is_not_contained_when_only_the_latest_close_qualifies():
    assert R.light_credit(_wk(4.0, 4.6, 13.0, 14.17), _wk(4.0, 4.6, 14.09, 14.17))[0] == "amber"


def test_credit_is_not_contained_when_the_spread_was_4_5_a_week_earlier():
    assert R.light_credit(_wk(4.0, 4.6, 13.0, 14.17), _wk(4.5, 4.6, 13.0, 14.17))[0] == "amber"


def test_credit_is_green_after_a_capitulation_peak_that_is_compressing():
    status, legs = R.light_credit(_wk(5.5, 6.0, 17.0, 17.5), _wk(5.5, 6.0, 17.2, 17.5))
    assert status == "green" and legs["capitulation"] is True


def test_credit_is_red_when_the_peak_fell_short_of_6():
    assert R.light_credit(_wk(5.4, 5.99, 17.0, 17.5), _wk(5.4, 5.99, 17.2, 17.5))[0] == "red"


def test_credit_is_red_when_capitulation_compressed_49_bp_only():
    assert R.light_credit(_wk(5.51, 6.0, 17.0, 17.5), _wk(5.5, 6.0, 17.2, 17.5))[0] == "red"


def test_credit_is_red_at_a_spread_of_5():
    assert R.light_credit(_wk(5.0, 5.2, 16.0, 16.5), _wk(4.9, 5.2, 16.0, 16.5))[0] == "red"


def test_credit_is_amber_just_below_5_when_not_contained():
    assert R.light_credit(_wk(4.99, 5.2, 16.0, 16.5), _wk(4.9, 5.2, 16.0, 16.5))[0] == "amber"


def test_credit_has_no_reading_when_a_spread_is_missing():
    assert R.light_credit(_wk(None, 5.2, 16.0, 16.5), _wk(4.9, 5.2, 16.0, 16.5))[0] is None


# ---------- light 3: rates and bond volatility ----------
def test_rates_are_green_on_lower_highs_15_bp_below_the_peak_and_calmer_bonds():
    assert R.light_rates([5.20, 5.10, 5.00], 4.95, 5.10, False, 90.0, 96.0)[0] == "green"


def test_rates_are_amber_14_bp_below_the_peak():
    assert R.light_rates([5.20, 5.10, 5.00], 4.96, 5.10, False, 90.0, 96.0)[0] == "amber"


def test_rates_are_amber_when_one_weekly_high_is_not_lower():
    assert R.light_rates([5.12, 4.94, 5.08], 5.01, 5.31, False, 90.4, 96.0)[0] == "amber"


def test_rates_are_amber_when_a_weekly_high_only_equals_the_one_before():
    assert R.light_rates([5.20, 5.10, 5.10], 4.90, 5.31, False, 90.0, 96.0)[0] == "amber"


def test_rates_are_amber_when_bond_volatility_sits_on_its_average():
    assert R.light_rates([5.20, 5.10, 5.00], 4.90, 5.31, False, 96.0, 96.0)[0] == "amber"


def test_rates_are_red_on_a_new_90_day_high_whatever_else_holds():
    assert R.light_rates([5.20, 5.10, 5.00], 4.90, 5.31, True, 90.0, 96.0)[0] == "red"


def test_rates_are_red_when_bond_volatility_is_above_120_and_above_its_average():
    assert R.light_rates([5.0, 5.1, 5.2], 5.2, 5.4, False, 120.01, 110.0)[0] == "red"


def test_rates_are_not_red_at_120_exactly():
    assert R.light_rates([5.0, 5.1, 5.2], 5.2, 5.4, False, 120.0, 110.0)[0] == "amber"


def test_rates_are_not_red_above_120_when_volatility_is_below_its_average():
    assert R.light_rates([5.0, 5.1, 5.2], 5.2, 5.4, False, 125.0, 130.0)[0] == "amber"


def test_rates_stay_amber_without_a_bond_volatility_reading():
    status, legs = R.light_rates([5.20, 5.10, 5.00], 4.90, 5.31, False, None, None)
    assert status == "amber" and legs["calm"] is None


def test_rates_have_no_reading_without_the_yield():
    assert R.light_rates([None, None, None], None, None, None, 90.0, 96.0)[0] is None


# ---------- light 4: capitulation and technical turn ----------
def test_turn_is_green_above_40_per_cent_with_the_ratio_over_both_averages():
    assert R.light_turn(40.1, 0.5, 2.0, False, False)[0] == "green"


def test_turn_is_not_green_at_40_per_cent_exactly():
    assert R.light_turn(40.0, 0.5, 2.0, False, False)[0] == "amber"


def test_turn_is_not_green_when_the_ratio_is_under_its_50_day_average():
    assert R.light_turn(55.0, 0.5, -0.1, False, True)[0] == "amber"


def test_turn_is_not_green_when_the_ratio_is_under_its_20_day_average():
    assert R.light_turn(55.0, -0.1, 3.0, False, True)[0] == "amber"


def test_turn_is_red_on_a_new_low_with_thin_breadth_and_no_panic_spike():
    assert R.light_turn(24.9, -5.0, -14.0, True, False)[0] == "red"


def test_turn_is_amber_when_a_panic_spike_came_first():
    status, legs = R.light_turn(11.9, -0.2, -13.97, True, True)
    assert status == "amber" and legs == {"breadth": False, "trend": False, "new_low": True, "thin": True, "spike": True}


def test_turn_is_not_red_at_25_per_cent_exactly():
    assert R.light_turn(25.0, -5.0, -14.0, True, False)[0] == "amber"


def test_turn_is_not_red_without_a_new_low():
    assert R.light_turn(11.9, -0.2, -13.97, False, False)[0] == "amber"


def test_turn_has_no_reading_without_breadth():
    assert R.light_turn(None, -0.2, -13.97, False, False)[0] is None


# ---------- light 5: real cash drag and low-correlation funds ----------
def test_cash_is_green_when_the_real_rate_is_below_minus_1_and_two_funds_qualify():
    assert R.light_cash(-1.01, 2)[0] == "green"


def test_cash_is_amber_at_minus_1_exactly():
    assert R.light_cash(-1.0, 4)[0] == "amber"


def test_cash_is_amber_with_one_qualifying_fund():
    assert R.light_cash(-1.59, 1)[0] == "amber"


def test_cash_is_red_when_no_fund_qualifies():
    assert R.light_cash(-1.59, 0)[0] == "red"


def test_cash_has_no_reading_without_the_real_rate():
    assert R.light_cash(None, 3)[0] is None


def test_a_fund_qualifies_below_045_above_its_average_and_ahead_of_cash():
    assert R.sleeve_ok(0.44, True, 0.30, 0.21) is True


@pytest.mark.parametrize("c52, above, r30, cash", [(0.45, True, 0.30, 0.21), (0.10, False, 0.30, 0.21), (0.10, True, 0.21, 0.21), (None, True, 0.30, 0.21)])
def test_a_fund_fails_on_any_one_condition(c52, above, r30, cash):
    assert R.sleeve_ok(c52, above, r30, cash) is False


# ---------- readings ----------
def test_drawdown_is_measured_from_the_highest_close_of_52_weeks():
    s = _daily([100, 120, 110, 108])
    assert R.drawdown(s, FRI) == {"dd": -10.0, "hi_date": "2026-12-02"}


def test_drawdown_ignores_a_higher_close_older_than_52_weeks():
    idx = pd.to_datetime(["2025-11-20", "2026-06-01", "2026-12-04"])
    assert R.drawdown(pd.Series([200.0, 100.0, 95.0], index=idx), FRI)["dd"] == -5.0


def test_drawdown_does_not_look_past_the_weekly_close():
    s = _daily([100, 90, 150], end="2026-12-07")                 # Thu, Fri, Mon
    assert R.drawdown(s, FRI)["dd"] == -10.0


def test_peak_of_90_days_and_its_date():
    idx = pd.to_datetime(["2026-08-20", "2026-10-05", "2026-11-25", "2026-12-04"])
    assert R.peak90(pd.Series([9.0, 5.31, 5.2, 5.01], index=idx), FRI) == (5.31, "2026-10-05")


def test_weekly_highs_of_the_last_three_weeks_oldest_first():
    s = _daily([5.0, 5.12, 5.1, 5.0, 4.9, 4.9, 4.94, 4.9, 4.8, 4.85, 5.0, 5.08, 5.05, 5.0, 5.01])
    assert R.weekly_highs(s, FRI) == [5.12, 4.94, 5.08]


def test_a_new_90_day_high_must_be_set_inside_the_week():
    assert R.new_high(_daily([5.0] * 30 + [5.1, 5.0, 5.0, 5.0, 5.0]), FRI) is True
    assert R.new_high(_daily([5.0] * 25 + [5.3] + [5.0] * 4 + [5.1, 5.0, 5.0, 5.0, 5.0]), FRI) is False


def test_equalling_the_old_high_is_not_a_new_high():
    assert R.new_high(_daily([5.0] * 25 + [5.1] + [5.0] * 4 + [5.1, 5.0, 5.0, 5.0, 5.0]), FRI) is False


def test_share_of_stocks_above_their_average():
    up, down = _daily(list(range(1, 61))), _daily(list(range(60, 0, -1)))
    closes = {"A": up, "B": up * 2, "C": down, "D": down * 3, "NEW": _daily([1, 2, 3])}
    assert R.share_above(closes, FRI, 50) == {"pct": 50.0, "above": 2, "n": 4}


def test_share_above_uses_closes_up_to_the_weekly_close_only():
    s = _daily(list(range(60, 0, -1)) + [500], end="2026-12-07")
    assert R.share_above({"A": s}, FRI, 50)["pct"] == 0.0


def test_ratio_against_its_averages_and_a_new_60_session_low_in_the_week():
    num, den = _daily([100.0] * 70 + [90, 89, 88, 87, 86]), _daily([10.0] * 75)
    r = R.ratio_reading(num, den, FRI)
    assert r["low60"] is True and r["vs20"] < 0 and r["vs50"] < 0
    assert r["vs20"] == round((8.6 / ((15 * 10 + 9 + 8.9 + 8.8 + 8.7 + 8.6) / 20) - 1) * 100, 2)


def test_no_new_low_when_the_ratio_was_lower_earlier_in_the_60_sessions():
    num, den = _daily([100.0] * 40 + [80] + [100] * 29 + [90, 89, 88, 87, 86]), _daily([10.0] * 75)
    assert R.ratio_reading(num, den, FRI)["low60"] is False


def test_ratio_follows_the_denominators_calendar():
    num = pd.Series([100.0, 110.0, 120.0], index=pd.to_datetime(["2026-12-02", "2026-12-03", "2026-12-05"]))
    den = pd.Series([10.0, 10.0], index=pd.to_datetime(["2026-12-03", "2026-12-04"]))
    assert list(R.ratio_series(num, den).round(2)) == [11.0, 11.0]


def test_backwardation_needs_a_close_above_1_in_the_last_20_sessions():
    vix3m = _daily([20.0] * 30)
    old = R.backwardation(_daily([19.0] * 5 + [23.2] + [19.0] * 24), vix3m, FRI)                # the spike was 24 sessions ago
    assert old["spike"] is False and old["max"] == 0.95
    hit = R.backwardation(_daily([19.0] * 15 + [23.2] + [19.0] * 14), vix3m, FRI)               # 14 sessions ago
    assert hit["spike"] is True and hit["max"] == 1.16 and hit["max_date"] == "2026-11-16" and hit["last"] == 0.95


def test_a_ratio_of_exactly_1_is_not_backwardation():
    assert R.backwardation(_daily([19.0] * 15 + [20.0] + [19.0] * 14), _daily([20.0] * 30), FRI)["spike"] is False


def test_return_over_21_sessions():
    s = _daily(list(range(100, 130)))
    assert R.ret_sessions(s, FRI, 21) == round((129 / 108 - 1) * 100, 2)
    assert R.ret_sessions(_daily([1, 2, 3]), FRI, 21) is None


def test_inflation_known_on_a_past_friday_lags_publication_by_20_days():
    hicp = pd.Series([3.5, 3.8, 4.03], index=pd.to_datetime(["2026-08-01", "2026-09-01", "2026-10-01"]))
    assert R.hicp_known(hicp, dt.date(2026, 11, 13)) == ("2026-09", 3.8)        # October is out on 20 Nov
    assert R.hicp_known(hicp, dt.date(2026, 11, 20)) == ("2026-10", 4.03)


# ---------- one week, end to end ----------
def _weeks(pattern, n):
    """Daily closes over n sessions (whole weeks) whose weekly returns repeat `pattern`, in per cent; the last week gets the last entry."""
    k, vals, v = n // 5, [], 100.0
    for w in range(k):
        f = (1 + pattern[(w - k) % len(pattern)] / 100) ** 0.2
        for _ in range(5):
            v *= f
            vals.append(v)
    return _daily(vals)


def _inputs():
    """Series built so that each light has a known answer on Friday 4 Dec 2026."""
    n = 320
    flat = _daily([100.0] * n)
    world = _daily([100.0] * (n - 30) + [110.0] + [107.0] * 29)                     # -2.73% from its high: no discount
    spy = _daily([100.0] * (n - 25) + [100 - 0.2 * i for i in range(25)])           # falling
    rsp = _daily([100.0] * n)                                                       # flat: beats SPY, ratio above its average
    falling = _daily([200 - 0.5 * i for i in range(n)])
    rising = _daily([100 + 0.5 * i for i in range(n)])
    closes = {f"F{i}": falling * (1 + i / 10) for i in range(8)}
    closes.update({f"R{i}": rising * (1 + i / 10) for i in range(2)})               # 2 of 10 above their 50-day average: 20%
    basket = _daily([300 - 0.4 * i for i in range(n)])                              # falling against flat staples: new low
    vix, vix3m = _daily([18.0] * n), _daily([20.0] * n)                             # no panic spike
    hy = _daily([3.4] * (n - 12) + [3.77, 3.7, 3.68, 3.66, 3.6, 3.6, 3.58, 3.57, 3.56, 3.55, 3.55, 3.55])
    ccc = _daily([13.0] * (n - 12) + [14.17, 14.15, 14.12, 14.1, 14.1, 14.1, 14.09, 14.0, 13.9, 13.8, 13.6, 13.58])   # 14.09 on Fri 27 Nov
    y10 = _daily([4.8] * (n - 44) + [5.31] + [5.0] * 28 + [5.0, 5.12, 5.1, 5.0, 4.9, 4.9, 4.94, 4.9, 4.8, 4.85, 5.0, 5.08, 5.05, 5.0, 5.01])
    move = _daily([100.0] * (n - 10) + [90.0] * 10)
    estr = _daily([2.445] * n)
    hicp = pd.Series([3.8, 4.03], index=pd.to_datetime(["2026-09-01", "2026-10-01"]))
    xeon = _daily([100 * (1 + 0.0001) ** i for i in range(n)])                      # about 0.21% in 21 sessions
    wk = pd.date_range(end="2026-12-04", periods=60, freq="W-FRI")
    basket_w = pd.Series([(-1) ** i * 2.0 for i in range(60)], index=wk)
    good = _weeks([-0.5, -0.5, 1.0, 1.0], n)                                        # no link to the basket's two-week swing, rising, ahead of cash
    bad = _weeks([0.5, 0.5, -1.0, -1.0], n)                                         # falling: below its 50-day average
    return {"world_eur": world, "spy": spy, "rsp": rsp, "xlp": flat, "basket": basket, "closes": closes, "vix": vix, "vix3m": vix3m, "move": move,
            "hy": hy, "ccc": ccc, "y10": y10, "tips10": _daily([2.9] * n), "estr": estr, "hicp": hicp, "xeon": xeon, "basket_w": basket_w,
            "sleeves": {"TDIV": good, "EGOV": good * 2, "RSP": bad}, "spy_pe": 22.0, "spy_close": spy}


def test_one_week_end_to_end():
    row = R.evaluate(_inputs(), FRI)
    assert row["week"] == "2026-12-04" and row["end"] == "2026-12-04"
    assert row["s"] == {"broad": "amber", "credit": "amber", "rates": "amber", "turn": "red", "cash": "green"}
    r = row["r"]
    assert r["broad"]["dd_world"] == -2.73 and r["broad"]["rotation"] is True and r["broad"]["erp"] is not None
    assert r["credit"]["hy"] == 3.55 and r["credit"]["hy_peak"] == 3.77 and r["credit"]["ccc_gap"] == 59 and r["credit"]["ccc_gap_prev"] == 8
    assert r["rates"]["highs"] == [5.12, 4.94, 5.08] and r["rates"]["gap"] == 30 and r["rates"]["move"] == 90.0 and r["rates"]["real10"] == 2.9
    assert r["turn"]["b50"] == 20.0 and r["turn"]["low60"] is True and r["turn"]["spike"] is False
    assert r["cash"]["real"] == -1.59 and r["cash"]["hicp_month"] == "2026-10" and r["cash"]["n"] == 2
    assert [s["ok"] for s in row["sleeves"]] == [True, True, False] and row["sleeves"][0]["id"] == "TDIV"


def test_one_missing_input_blanks_its_light_only():
    d = _inputs(); d["move"] = None; d["hy"] = None
    row = R.evaluate(d, FRI)
    assert row["s"]["credit"] is None and row["s"]["rates"] == "amber" and row["s"]["cash"] == "green"


def test_no_number_in_a_row_is_nan():
    import json
    import math
    row = R.evaluate(_inputs(), FRI)
    def walk(x):
        if isinstance(x, dict): return all(walk(v) for v in x.values())
        if isinstance(x, list): return all(walk(v) for v in x)
        return not (isinstance(x, float) and (math.isnan(x) or math.isinf(x)))
    assert walk(row) and "NaN" not in json.dumps(row)


# ---------- the weekly lock and the history file ----------
def _row(week, status="amber", final=True, **kw):
    return dict({"week": week, "end": week, "final": final, "s": {k: status for k in R.LIGHTS}, "r": {}}, **kw)


def test_history_gains_a_new_week_in_date_order():
    h = R.update_history([_row("2026-11-27")], _row("2026-12-04", final=False))
    assert [x["week"] for x in h] == ["2026-11-27", "2026-12-04"]


def test_a_provisional_week_is_replaced_by_the_next_reading():
    h = R.update_history([_row("2026-12-04", "red", final=False)], _row("2026-12-04", "amber", final=True))
    assert len(h) == 1 and h[0]["s"]["broad"] == "amber" and h[0]["final"] is True


def test_a_final_week_is_never_recalculated():
    h = R.update_history([_row("2026-12-04", "amber", final=True)], _row("2026-12-04", "green", final=True))
    assert h[0]["s"]["broad"] == "amber"


def test_weeks_in_the_same_colour_count_back_from_the_newest():
    h = [_row("2026-11-13", "red"), _row("2026-11-20", "amber"), _row("2026-11-27", "amber"), _row("2026-12-04", "amber", final=False)]
    assert R.weeks_same(h, "broad") == 3


def test_weeks_in_the_same_colour_stop_at_a_gap_in_the_weeks():
    h = [_row("2026-11-13", "amber"), _row("2026-11-27", "amber"), _row("2026-12-04", "amber")]
    assert R.weeks_same(h, "broad") == 2


def test_backfill_rebuilds_past_weeks_once_and_flags_them():
    h = R.backfill(_inputs(), FRI, weeks=4, history=[_row("2026-11-20", "red")])
    assert [x["week"] for x in h] == ["2026-11-06", "2026-11-13", "2026-11-20", "2026-11-27"]
    assert h[2]["s"]["broad"] == "red" and "rebuilt" not in h[2]                    # a week already on file is left alone
    assert all(x["rebuilt"] and x["final"] for i, x in enumerate(h) if i != 2)


def test_a_week_left_provisional_by_a_missed_run_is_rebuilt_and_locked():
    h = R.backfill(_inputs(), FRI, weeks=2, history=[_row("2026-11-27", "red", final=False)])
    stale = next(x for x in h if x["week"] == "2026-11-27")
    assert stale["final"] is True and stale["rebuilt"] is True and stale["s"]["broad"] != "red"


def test_the_published_block_counts_lights_and_weeks():
    row = R.evaluate(_inputs(), FRI)
    hist = R.update_history([_row("2026-11-27", "amber")], dict(row, final=True))
    b = R.block(row, hist, final=True, pending=[], asof=dt.date(2026, 12, 9))
    assert b["week"] == "2026-12-04" and b["final"] is True and b["rules"] == 1 and b["asof"] == "2026-12-09"
    assert b["counts"] == {"green": 1, "amber": 3, "red": 1, "none": 0}
    assert [s["id"] for s in b["signals"]] == ["broad", "credit", "rates", "turn", "cash"]
    assert {s["id"]: s["weeks"] for s in b["signals"]} == {"broad": 2, "credit": 2, "rates": 2, "turn": 1, "cash": 1}
    assert b["cash"] == {"estr": 2.445, "hicp": 4.03, "hicp_month": "2026-10", "real": -1.59}
    assert b["history"][-1][0] == "2026-12-04" and len(b["history"][-1]) == 3 + len(R.LIGHTS)
    assert b["span"] == 2                                   # weeks on file: a count that reaches it means "at least"


def test_reading_and_saving_the_history_file(tmp_path):
    p = tmp_path / "reentry_history.json"
    assert R.load_history(p) == []
    R.save_history(p, [_row("2026-12-04")])
    assert R.load_history(p)[0]["week"] == "2026-12-04"
    p.write_text("not json")
    assert R.load_history(p) == []


# ---------- a run: read the week, lock it, keep the file ----------
def test_a_saturday_run_is_provisional_and_writes_the_history(tmp_path):
    p, d = tmp_path / "reentry_history.json", _inputs()
    d["hy"], d["ccc"] = d["hy"].iloc[:-1], d["ccc"].iloc[:-1]                    # credit data stops on Thursday
    b = R.run(d, dt.date(2026, 12, 5), p)
    assert b["week"] == "2026-12-04" and b["final"] is False and b["pending"] == ["hy", "ccc"]
    hist = R.load_history(p)
    assert len(hist) == 27 and hist[-1]["final"] is False and all(h["final"] and h["rebuilt"] for h in hist[:-1])


def test_the_week_locks_on_the_run_that_has_all_its_inputs(tmp_path):
    p, d = tmp_path / "reentry_history.json", _inputs()
    short = dict(d, hy=d["hy"].iloc[:-1])
    assert R.run(short, dt.date(2026, 12, 5), p)["final"] is False
    b = R.run(d, dt.date(2026, 12, 8), p)
    assert b["final"] is True and b["pending"] == [] and R.load_history(p)[-1]["final"] is True and len(R.load_history(p)) == 27


def test_a_locked_week_does_not_move_with_later_data(tmp_path):
    p, d = tmp_path / "reentry_history.json", _inputs()
    first = R.run(d, dt.date(2026, 12, 8), p)
    crash = dict(d, world_eur=d["world_eur"] * 0.5, hy=d["hy"] + 3)
    later = R.run(crash, dt.date(2026, 12, 9), p)
    assert later["signals"] == first["signals"] and later["final"] is True and later["asof"] == "2026-12-09"


def test_a_new_week_starts_a_new_row(tmp_path):
    p, d = tmp_path / "reentry_history.json", _inputs()
    R.run(d, dt.date(2026, 12, 8), p)
    b = R.run(d, dt.date(2026, 12, 12), p)                                       # Saturday: the week to 11 Dec, with no data for it yet
    assert b["week"] == "2026-12-11" and b["final"] is False and len(R.load_history(p)) == 28


# ---------- a Friday on which a market was closed, and inputs the first version did not watch ----------
HOL = dt.date(2026, 12, 25)          # Christmas Day 2026 is a Friday


def _upto_day(end, n=12, v=1.0):
    return pd.Series(v, index=pd.bdate_range(end=end, periods=n), dtype=float)


def _holiday_week():
    """Every market closed on Friday 25 Dec; Xetra also closed on Thursday 24 Dec."""
    us, de = "2026-12-24", "2026-12-23"
    d = {k: _upto_day(us) for k in ("spy", "rsp", "xlp", "vix", "vix3m", "hy", "ccc", "y10", "move", "estr")}
    d.update({"world_eur": _upto_day(de), "xeon": _upto_day(de)})
    d["sleeves"] = {"TDIV": _upto_day(us), "EGOVS": _upto_day(us), "EUDV": _upto_day(de), "SXXP": _upto_day(de), "EGOV": _upto_day(de), "RSP": _upto_day(us)}
    d["closes"] = {f"S{i}": _upto_day(us) for i in range(10)}
    return d


def test_a_week_whose_friday_was_a_holiday_is_final_from_tuesday():
    assert R.finality(_holiday_week(), HOL, dt.date(2026, 12, 29)) == (True, [])


def test_before_tuesday_a_holiday_cannot_be_told_from_late_data():
    final, pending = R.finality(_holiday_week(), HOL, dt.date(2026, 12, 28))
    assert final is False and {"spy", "hy", "world_eur", "estr"} <= set(pending)


def test_a_holiday_for_one_market_only_does_not_hold_up_the_week():
    d = _holiday_week()                                          # US closed on the Friday, Europe open
    for k in ("world_eur", "xeon", "estr"):
        d[k] = _upto_day("2026-12-25")
    d["sleeves"] = {k: _upto_day("2026-12-25") for k in d["sleeves"]}
    d["sleeves"]["RSP"] = _upto_day("2026-12-24")
    assert R.finality(d, HOL, dt.date(2026, 12, 29)) == (True, [])


def test_an_input_is_late_not_on_holiday_when_its_own_market_traded_that_friday():
    d = _holiday_week()
    d["xlp"] = _upto_day("2026-12-25")                           # another US share did trade on the Friday
    final, pending = R.finality(d, HOL, dt.date(2026, 12, 29))
    assert final is False and set(pending) == {"spy", "rsp", "vix", "vix3m"}


def test_one_series_alone_is_not_enough_to_call_a_holiday():
    d = {"hy": _upto_day("2026-12-24"), "spy": _upto_day("2026-12-25"), "rsp": _upto_day("2026-12-25")}
    assert R.finality(d, HOL, dt.date(2026, 12, 29)) == (False, ["hy"])


def test_the_euro_overnight_rate_is_late_when_frankfurt_traded_that_friday():
    d = _holiday_week()
    d["world_eur"], d["xeon"] = _upto_day("2026-12-25"), _upto_day("2026-12-25")
    d["sleeves"] = {}
    final, pending = R.finality(d, HOL, dt.date(2026, 12, 29))
    assert "estr" in pending and final is False


def test_a_fund_of_light_five_that_stops_before_friday_keeps_the_week_open():
    d = {k: _upto_day("2026-12-04") for k in R.DAILY}
    d["sleeves"] = {"TDIV": _upto_day("2026-12-02"), "EGOVS": _upto_day("2026-12-04"), "EUDV": _upto_day("2026-12-04")}
    assert R.finality(d, FRI, dt.date(2026, 12, 8)) == (False, ["fund:TDIV"])


def test_stale_stock_prices_keep_the_week_open():
    d = {k: _upto_day("2026-12-04") for k in R.DAILY}
    d["closes"] = {f"S{i}": _upto_day("2026-12-04") for i in range(8)}
    d["closes"].update({f"T{i}": _upto_day("2026-11-20") for i in range(2)})          # 2 of 10 stopped two weeks ago
    assert R.finality(d, FRI, dt.date(2026, 12, 8)) == (False, ["stocks"])


def test_a_few_stocks_on_a_local_holiday_do_not_keep_the_week_open():
    d = {k: _upto_day("2026-12-04") for k in R.DAILY}
    d["closes"] = {f"S{i}": _upto_day("2026-12-04") for i in range(19)}
    d["closes"]["J0"] = _upto_day("2026-11-27")                                       # 1 of 20
    d["closes"].update({f"K{i}": _upto_day("2026-12-02") for i in range(3)})          # stopped on Wednesday: still counted as fresh
    assert R.finality(d, FRI, dt.date(2026, 12, 8)) == (True, [])


def test_short_weeks_names_the_inputs_whose_week_ended_before_friday():
    s = R.short_weeks(_holiday_week(), HOL)
    assert s["spy"] == "2026-12-24" and s["world_eur"] == "2026-12-23" and s["fund:EUDV"] == "2026-12-23" and "stocks" not in s
    assert R.short_weeks({k: _upto_day("2026-12-04") for k in R.DAILY}, FRI) == {}


def test_a_holiday_week_is_locked_on_tuesday_with_its_last_session_as_the_week_end(tmp_path):
    d = _inputs()
    cut = pd.Timestamp("2026-12-03")                                                  # pretend Friday 4 Dec was a holiday everywhere
    for k, v in list(d.items()):
        if isinstance(v, pd.Series) and k not in ("hicp", "basket_w"):
            d[k] = v[v.index <= cut]
    d["closes"] = {k: v[v.index <= cut] for k, v in d["closes"].items()}
    d["sleeves"] = {k: v[v.index <= cut] for k, v in d["sleeves"].items()}
    b = R.run(d, dt.date(2026, 12, 8), tmp_path / "h.json", weeks=2)
    assert b["final"] is True and b["pending"] == [] and b["week"] == "2026-12-04" and b["week_ending"] == "2026-12-03"
    assert b["short"]["spy"] == "2026-12-03" and b["short"]["hy"] == "2026-12-03"


def test_the_real_cash_rate_is_the_difference_of_the_two_figures_as_shown():
    d = _inputs()
    d["estr"] = _daily([2.447] * 320)
    d["hicp"] = pd.Series([3.8, 4.0349], index=pd.to_datetime(["2026-09-01", "2026-10-01"]))
    r = R.evaluate(d, FRI)["r"]["cash"]
    assert r["hicp"] == 4.03 and r["estr"] == 2.447 and r["real"] == -1.58           # 2.447 - 4.03, not 2.447 - 4.0349


def test_rebuilt_weeks_carry_the_day_they_were_rebuilt(tmp_path):
    b = R.run(_inputs(), dt.date(2026, 12, 9), tmp_path / "h.json", weeks=3)
    rows = R.load_history(tmp_path / "h.json")
    assert b["rebuilt_on"] == "2026-12-09" and all(h["read"] == "2026-12-09" for h in rows)
    b2 = R.run(_inputs(), dt.date(2026, 12, 10), tmp_path / "h.json", weeks=3)       # the next day changes nothing: the rows are locked
    assert b2["rebuilt_on"] == "2026-12-09" and [h["read"] for h in R.load_history(tmp_path / "h.json")] == ["2026-12-09"] * len(rows)


# ---------- phase 3: the premium leg of the first light reads the dated reference, like for like ----------
def _with_ref(ref):
    d = _inputs(); d["erp_ref"] = ref
    return R.evaluate(d, FRI)


def test_premium_leg_compares_the_reference_premium_with_its_own_median():
    row = _with_ref({"now": 1.7, "median": 1.63, "date": "2026-09-30"})
    assert row["legs"]["broad"]["premium"] is True and row["s"]["broad"] == "green"
    assert row["r"]["broad"]["erp_median"] == 1.63 and row["r"]["broad"]["erp_ref_now"] == 1.7 and row["r"]["broad"]["erp_ref_date"] == "2026-09-30"


def test_premium_leg_is_false_when_the_reference_premium_is_below_its_median_even_if_the_live_one_is_above():
    row = _with_ref({"now": -1.14, "median": -0.9, "date": "2026-09-30"})          # live premium about -0.5 here, above -0.9: not used
    assert row["legs"]["broad"]["premium"] is False and row["s"]["broad"] == "amber"


def test_premium_leg_ignores_a_reference_older_than_100_days():
    row = _with_ref({"now": 2.0, "median": 1.0, "date": "2026-08-25"})             # 101 days before Friday 4 Dec
    assert row["legs"]["broad"]["premium"] is None and row["r"]["broad"]["erp_median"] is None and row["r"]["broad"]["erp_ref_now"] is None


def test_premium_leg_counts_a_reference_exactly_100_days_old():
    assert _with_ref({"now": 2.0, "median": 1.0, "date": "2026-08-26"})["legs"]["broad"]["premium"] is True


def test_a_reference_without_its_own_premium_does_not_count():
    assert _with_ref({"median": 1.0, "date": "2026-09-30"})["legs"]["broad"]["premium"] is None


def test_premium_leg_ignores_a_reference_dated_after_the_week():
    # a reference for a later month was not known at that weekly close
    assert _with_ref({"now": 2.0, "median": 1.0, "date": "2026-12-31"})["legs"]["broad"]["premium"] is None


def test_a_rebuilt_week_never_uses_the_reference():
    d = _inputs(); d["erp_ref"] = {"now": 2.0, "median": 1.0, "date": "2026-09-30"}
    row = R.evaluate(d, FRI, rebuilt=True)
    assert row["legs"]["broad"]["premium"] is None and row["r"]["broad"]["erp_median"] is None and row["r"]["broad"]["erp_ref_now"] is None
