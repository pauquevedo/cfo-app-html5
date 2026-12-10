"""Phase 2: valuation, capex against operating cash flow, net liquidity, euro pulse. Fixed data, no network."""
import datetime as dt

import pandas as pd
import pytest

from live import fundamentals as F


def s(pairs):
    return pd.Series([v for _, v in pairs], index=pd.to_datetime([d for d, _ in pairs]), dtype=float)


# ---------- Bundesbank ----------
CSV = '﻿"",BBSIS.D.X,BBSIS.D.X_FLAGS\n"","Yields, derived",\nDecimals,2,\nlast update,2026-12-08 13:08:38,\n2026-12-04,3.06,\n2026-12-05,.,No value available\n2026-12-07,3.04,\n2026-12-08,3.05,\n'


def test_bundesbank_rows_without_a_value_are_left_out():
    b = F.parse_bundesbank(CSV)
    assert list(b.index.strftime("%Y-%m-%d")) == ["2026-12-04", "2026-12-07", "2026-12-08"]
    assert b.iloc[-1] == 3.05


def test_bundesbank_text_with_no_dated_rows_gives_an_empty_series():
    assert len(F.parse_bundesbank("<html>busy</html>")) == 0


# ---------- net liquidity ----------
def weekly(start, n, v0, step):
    d0 = pd.Timestamp(start)
    return s([((d0 + pd.Timedelta(weeks=i)).strftime("%Y-%m-%d"), v0 + step * i) for i in range(n)])


def liq_inputs():
    walcl = weekly("2025-11-05", 57, 6_700_000, 1_000)        # millions; last 2026-12-02
    tga = weekly("2025-11-05", 57, 900_000, 0)                 # millions
    rrp = s([("2026-12-01", 5.0), ("2026-12-02", 1.0), ("2026-12-03", 9.0)]).combine_first(weekly("2025-11-05", 56, 2.0, 0))   # billions, daily
    return walcl, tga, rrp


def test_net_liquidity_subtracts_treasury_account_and_reverse_repo_in_the_same_unit():
    walcl, tga, rrp = liq_inputs()
    b = F.net_liquidity(walcl, tga, rrp)
    assert b["date"] == "2026-12-02"
    assert b["walcl"] == 6.756 and b["tga"] == 0.9 and b["rrp"] == 0.001
    assert b["net"] == 5.855                               # 6.756 - 0.900 - 0.001


def test_net_liquidity_changes_are_in_billions_over_4_and_13_weeks():
    walcl, tga, rrp = liq_inputs()
    b = F.net_liquidity(walcl, tga, rrp)
    assert b["d4w"] == 5.0      # 4 x 1,000 millions of balance sheet + 1 billion less reverse repo
    assert b["d13w"] == 14.0


def test_net_liquidity_keeps_52_weekly_points_ending_on_the_last_date():
    b = F.net_liquidity(*liq_inputs())
    assert len(b["w"]) == 52 and b["w"][-1] == ["2026-12-02", 5.855]


def test_reverse_repo_is_read_on_the_balance_sheet_day_not_the_latest_day():
    walcl, tga, rrp = liq_inputs()
    assert F.net_liquidity(walcl, tga, rrp)["rrp"] == 0.001   # 2 Dec, not the 9.0 of 3 Dec


@pytest.mark.parametrize("bad", [2_000_000, 12_000_000])
def test_net_liquidity_outside_3_to_9_trillion_is_an_error(bad):
    walcl, tga, rrp = liq_inputs()
    with pytest.raises(ValueError):
        F.net_liquidity(weekly("2025-11-05", 57, bad, 0), tga, rrp)


@pytest.mark.parametrize("lo_hi", [3_901_000, 9_901_000])
def test_net_liquidity_at_the_edges_of_the_range_is_accepted(lo_hi):
    walcl, tga, rrp = liq_inputs()
    assert F.net_liquidity(weekly("2025-11-05", 57, lo_hi, 0), tga, rrp)["net"] in (3.0, 9.0)


def test_net_liquidity_without_a_series_is_none():
    walcl, tga, rrp = liq_inputs()
    assert F.net_liquidity(walcl, None, rrp) is None
    assert F.net_liquidity(walcl, tga.iloc[:0], rrp) is None


# ---------- twelve months of cash flow from SEC facts (cumulative within the fiscal year) ----------
def fact(start, end, val, filed="2026-01-01", form="10-Q"):
    return {"start": start, "end": end, "val": val, "filed": filed, "form": form}


CAL = [  # calendar fiscal year; values are year-to-date as the SEC stores them
    fact("2024-01-01", "2024-12-31", 100.0, form="10-K"),
    fact("2025-01-01", "2025-03-31", 20.0), fact("2025-01-01", "2025-06-30", 45.0), fact("2025-01-01", "2025-09-30", 75.0),
    fact("2025-01-01", "2025-12-31", 110.0, form="10-K"),
    fact("2026-01-01", "2026-03-31", 30.0), fact("2026-01-01", "2026-06-30", 65.0), fact("2026-01-01", "2026-09-30", 105.0),
]


def test_twelve_months_is_last_full_year_plus_this_year_to_date_minus_last_year_to_date():
    t = F.ttm(CAL)
    assert t["period"] == "2026-09-30" and t["ttm"] == 140.0     # 110 + 105 - 75


def test_twelve_months_right_after_an_annual_report_is_the_annual_figure():
    t = F.ttm(CAL[:5])
    assert t["period"] == "2025-12-31" and t["ttm"] == 110.0


def test_single_quarters_are_differences_of_the_year_to_date_figures():
    assert F.ttm(CAL)["q"] == [["2025-09-30", 30.0], ["2025-12-31", 35.0], ["2026-03-31", 30.0], ["2026-06-30", 35.0], ["2026-09-30", 40.0]]


def test_twelve_months_equals_the_sum_of_the_last_four_single_quarters():
    t = F.ttm(CAL)
    assert sum(v for _, v in t["q"][-4:]) == t["ttm"]


def test_a_missing_prior_year_to_date_gives_no_twelve_month_figure():
    assert F.ttm([f for f in CAL if f["end"] != "2025-09-30"]) is None


def test_a_missing_annual_report_gives_no_twelve_month_figure():
    assert F.ttm([f for f in CAL if f["end"] != "2025-12-31"]) is None


def test_a_restated_figure_filed_later_replaces_the_earlier_one():
    t = F.ttm(CAL + [fact("2025-01-01", "2025-09-30", 70.0, filed="2026-10-30")])
    assert t["ttm"] == 145.0


def test_a_fiscal_year_of_52_or_53_weeks_still_matches_its_prior_year():
    fy = [fact("2024-06-02", "2025-05-31", 200.0, form="10-K"), fact("2025-06-01", "2025-08-30", 40.0),      # 52/53-week calendar, ends drift by days
          fact("2024-06-02", "2024-08-31", 30.0)]
    t = F.ttm(fy)
    assert t["period"] == "2025-08-30" and t["ttm"] == 210.0


def test_a_three_month_figure_reported_beside_the_year_to_date_one_does_not_confuse_it():
    t = F.ttm(CAL + [fact("2026-07-01", "2026-09-30", 40.0), fact("2025-07-01", "2025-09-30", 30.0)])
    assert t["ttm"] == 140.0 and t["q"][-1] == ["2026-09-30", 40.0]


def test_no_facts_gives_none():
    assert F.ttm([]) is None and F.ttm(None) is None


# ---------- Yahoo as the cross-check ----------
def test_yahoo_twelve_months_needs_four_consecutive_quarters():
    q = s([("2025-12-31", 10), ("2026-03-31", 11), ("2026-06-30", 12), ("2026-09-30", 13)])
    assert F.yahoo_ttm(q) == {"period": "2026-09-30", "ttm": 46.0}


def test_yahoo_with_a_missing_quarter_gives_none():
    q = s([("2025-09-30", 9), ("2025-12-31", 10), ("2026-03-31", 11), ("2026-09-30", 13)])     # June is missing
    assert F.yahoo_ttm(q) is None


def test_yahoo_with_fewer_than_four_quarters_gives_none():
    assert F.yahoo_ttm(s([("2026-06-30", 12), ("2026-09-30", 13)])) is None and F.yahoo_ttm(None) is None


def test_yahoo_ignores_empty_quarters():
    q = s([("2025-12-31", 10), ("2026-03-31", 11), ("2026-06-30", float("nan")), ("2026-09-30", 13)])
    assert F.yahoo_ttm(q) is None


# ---------- capex against operating cash flow ----------
def test_capex_row_from_the_sec_with_yahoo_as_check():
    r = F.capex_row("MSFT", {"period": "2026-09-30", "ttm": 195.9e9, "q": []}, {"period": "2026-09-30", "ttm": 135.9e9, "q": []}, 3000e9,
                    {"period": "2026-09-30", "ttm": 196.9e9}, {"period": "2026-09-30", "ttm": 135.9e9})
    assert r["sym"] == "MSFT" and r["src"] == "sec" and r["period"] == "2026-09-30"
    assert r["ocf"] == 195.9 and r["capex"] == 135.9 and r["ratio"] == 69.4 and r["fcf"] == 60.0
    assert r["fcf_yield"] == 2.0 and r["check_pct"] == 0.5 and r["warn"] is False


def test_a_gap_over_2_per_cent_between_the_sec_and_yahoo_is_flagged():
    r = F.capex_row("X", {"period": "2026-09-30", "ttm": 100e9, "q": []}, {"period": "2026-09-30", "ttm": 50e9, "q": []}, 1000e9,
                    {"period": "2026-09-30", "ttm": 100e9}, {"period": "2026-09-30", "ttm": 51.1e9})
    assert r["check_pct"] == 2.2 and r["warn"] is True


def test_exactly_2_per_cent_is_not_flagged():
    r = F.capex_row("X", {"period": "2026-09-30", "ttm": 100e9, "q": []}, {"period": "2026-09-30", "ttm": 50e9, "q": []}, 1000e9,
                    {"period": "2026-09-30", "ttm": 102e9}, {"period": "2026-09-30", "ttm": 50e9})
    assert r["check_pct"] == 2.0 and r["warn"] is False


def test_yahoo_for_another_period_is_not_used_as_a_check():
    r = F.capex_row("X", {"period": "2026-09-30", "ttm": 100e9, "q": []}, {"period": "2026-09-30", "ttm": 50e9, "q": []}, 1000e9,
                    {"period": "2026-06-30", "ttm": 90e9}, {"period": "2026-06-30", "ttm": 40e9})
    assert r["check_pct"] is None and r["warn"] is False


def test_without_the_sec_yahoo_is_the_source_and_says_so():
    r = F.capex_row("X", None, None, 1000e9, {"period": "2026-09-30", "ttm": 100e9}, {"period": "2026-09-30", "ttm": 50e9})
    assert r["src"] == "yahoo" and r["ratio"] == 50.0 and r["check_pct"] is None and r["q"] == []


def test_without_either_source_the_row_says_not_available():
    r = F.capex_row("AMZN", None, None, 2000e9, None, None)
    assert r == {"sym": "AMZN", "src": None, "period": None, "ocf": None, "capex": None, "ratio": None, "fcf": None, "mcap": 2000.0, "fcf_yield": None,
                 "check_pct": None, "warn": False, "nm": None, "q": []}


def test_capex_reported_as_a_negative_outflow_is_read_as_spending():
    r = F.capex_row("X", None, None, None, {"period": "2026-09-30", "ttm": 100e9}, {"period": "2026-09-30", "ttm": -50e9})
    assert r["capex"] == 50.0 and r["ratio"] == 50.0 and r["fcf_yield"] is None and r["mcap"] is None


def test_operating_cash_flow_and_capex_for_different_periods_are_not_combined():
    r = F.capex_row("X", {"period": "2026-09-30", "ttm": 100e9, "q": []}, {"period": "2026-06-30", "ttm": 50e9, "q": []}, 1e12, None, None)
    assert r["src"] is None and r["ratio"] is None


def test_the_quarters_of_a_row_pair_cash_flow_and_capex_by_date():
    o = {"period": "2026-09-30", "ttm": 100e9, "q": [["2026-06-30", 20e9], ["2026-09-30", 30e9]]}
    c = {"period": "2026-09-30", "ttm": 50e9, "q": [["2026-06-30", 10e9], ["2026-09-30", 15e9]]}
    assert F.capex_row("X", o, c, 1e12, None, None)["q"] == [["2026-06-30", 20.0, 10.0], ["2026-09-30", 30.0, 15.0]]


def test_zero_or_negative_operating_cash_flow_gives_no_ratio():
    r = F.capex_row("X", {"period": "2026-09-30", "ttm": -5e9, "q": []}, {"period": "2026-09-30", "ttm": 50e9, "q": []}, 1e12, None, None)
    assert r["ratio"] is None and r["fcf"] == -55.0


# ---------- valuation ----------
INFO = {"SPY": {"trailingPE": 22.0}, "QQQ": {"trailingPE": 24.4},
        "MSFT": {"forwardPE": 19.7, "trailingPE": 25.0, "priceToSalesTrailing12Months": 9.87, "marketCap": 3.0e12},
        "NVDA": {"forwardPE": None, "trailingPE": -3.0, "priceToSalesTrailing12Months": 12.0}}


def test_valuation_block_turns_price_earnings_into_yields_and_premiums():
    v = F.valuation_block(INFO, ("SPY", "QQQ"), ("MSFT",), 5.01, dt.date(2026, 12, 9))
    assert v["asof"] == "2026-12-09"
    assert v["funds"] == [{"sym": "SPY", "pe_ttm": 22.0, "ey": 4.55}, {"sym": "QQQ", "pe_ttm": 24.4, "ey": 4.1}]
    assert v["stocks"] == [{"sym": "MSFT", "pe_fwd": 19.7, "pe_ttm": 25.0, "ps": 9.87, "ey_fwd": 5.08, "erp_fwd": 0.07, "mcap": 3000.0}]
    assert v["erp"] == {"pe_ttm": 22.0, "ey": 4.55, "y10": 5.01, "erp": -0.46}


def test_a_missing_or_negative_price_earnings_gives_no_yield():
    v = F.valuation_block(INFO, ("SPY",), ("NVDA", "ORCL"), 5.01, dt.date(2026, 12, 9))
    assert v["stocks"][0] == {"sym": "NVDA", "pe_fwd": None, "pe_ttm": None, "ps": 12.0, "ey_fwd": None, "erp_fwd": None, "mcap": None}
    assert v["stocks"][1]["sym"] == "ORCL" and v["stocks"][1]["pe_fwd"] is None


def test_without_the_ten_year_yield_there_is_no_premium():
    v = F.valuation_block(INFO, ("SPY",), ("MSFT",), None, dt.date(2026, 12, 9))
    assert v["erp"]["erp"] is None and v["erp"]["ey"] == 4.55 and v["stocks"][0]["erp_fwd"] is None


def test_without_the_index_fund_there_is_no_premium_block():
    assert F.valuation_block({}, ("SPY",), (), 5.0, dt.date(2026, 12, 9))["erp"] is None


# ---------- euro pulse and the two-year gap ----------
def test_euro_block_reads_each_figure_with_its_own_date():
    fred = {"hicp": s([("2026-09-01", 3.9), ("2026-10-01", 4.03)]), "ecb": s([("2026-12-08", 2.5)]), "estr": s([("2026-12-07", 2.44), ("2026-12-08", 2.445)])}
    e = F.euro_block(fred, s([("2026-12-08", 3.04)]), s([("2026-12-07", 3.2), ("2026-12-08", 3.25)]))
    assert e == {"hicp": 4.03, "hicp_month": "2026-10", "dfr": 2.5, "dfr_date": "2026-12-08", "estr": 2.445, "estr_date": "2026-12-08", "real": -1.59,
                 "bund2": 3.04, "bund10": 3.25, "bund_date": "2026-12-08", "slope": 0.21}


def test_euro_block_without_bund_or_inflation_keeps_what_there_is():
    e = F.euro_block({"estr": s([("2026-12-08", 2.445)])}, None, None)
    assert e["estr"] == 2.445 and e["real"] is None and e["bund2"] is None and e["bund_date"] is None and e["slope"] is None


def test_real_rate_is_rounded_from_the_printed_figures():
    fred = {"hicp": s([("2026-10-01", 4.03)]), "estr": s([("2026-12-08", 2.445)])}
    assert F.euro_block(fred, None, None)["real"] == -1.59        # 2.445 - 4.03 = -1.585


def test_two_year_gap_uses_the_last_day_both_markets_have():
    g = F.rate_gap(s([("2026-12-04", 4.79), ("2026-12-07", 4.80)]), s([("2026-12-04", 3.06), ("2026-12-07", 3.04), ("2026-12-08", 3.04)]))
    assert g == {"us2": 4.8, "de2": 3.04, "gap": 1.76, "date": "2026-12-07"}


def test_two_year_gap_without_a_common_day_is_none():
    assert F.rate_gap(s([("2026-12-04", 4.79)]), s([("2026-12-08", 3.04)])) is None and F.rate_gap(None, None) is None


# ---------- nothing that cannot be written to the file ----------
def test_blocks_hold_no_nan():
    import json
    import math
    q = s([("2025-12-31", 10), ("2026-03-31", float("nan")), ("2026-06-30", 12), ("2026-09-30", 13)])
    out = [F.yahoo_ttm(q), F.valuation_block({"SPY": {"trailingPE": float("nan")}}, ("SPY",), ("MSFT",), float("nan"), dt.date(2026, 12, 9)),
           F.euro_block({"hicp": s([("2026-10-01", float("nan"))])}, None, None)]
    text = json.dumps(out)
    assert "NaN" not in text and "Infinity" not in text


# ---------- the whole phase-2 block, with the network replaced ----------
def sec_json(facts):
    return {"units": {"USD": facts}}


def fake_sec(by_tag):
    def get(cik, tag):
        if tag not in by_tag:
            raise LookupError(tag)
        return sec_json(by_tag[tag])
    return get


def build(**over):
    fred = {"y10": s([("2026-12-07", 5.01)]), "y2": s([("2026-12-07", 4.80)]), "hicp": s([("2026-10-01", 4.03)]), "ecb": s([("2026-12-08", 2.5)]),
            "estr": s([("2026-12-08", 2.445)])}
    walcl, tga, rrp = liq_inputs()
    kw = dict(fred=fred, fred_get=lambda sid: {"WALCL": walcl, "WDTGAL": tga, "RRPONTSYD": rrp}[sid],
              sec_get=fake_sec({F.OCF_TAG: CAL, F.CAPEX_TAGS[0]: [dict(f, val=f["val"] / 2) for f in CAL]}),
              info_get=lambda sym: dict(INFO.get(sym, {})), cash_get=lambda sym: None, bund_get=lambda k: s([("2026-12-07", 3.04 if k == "bund2" else 3.25)]),
              today=dt.date(2026, 12, 9), errors=[])
    kw.update(over)
    return F.build(**kw), kw["errors"]


def test_build_returns_the_four_blocks_and_no_errors():
    b, errors = build()
    assert set(b) == {"valuation", "adtech_val", "capex", "liquidity", "euro", "rates"} and errors == []
    assert [r["sym"] for r in b["capex"]["rows"]] == ["MSFT", "GOOGL", "AMZN", "META", "ORCL"]
    assert b["capex"]["rows"][0]["src"] == "sec" and b["capex"]["rows"][0]["ratio"] == 50.0
    assert b["rates"] == {"us2": 4.8, "de2": 3.04, "gap": 1.76, "date": "2026-12-07"}
    assert b["liquidity"]["net"] == 5.855 and b["euro"]["bund10"] == 3.25


def test_build_tries_the_second_capex_label_when_the_first_has_nothing():
    b, errors = build(sec_get=fake_sec({F.OCF_TAG: CAL, F.CAPEX_TAGS[1]: [dict(f, val=f["val"] / 4) for f in CAL]}))
    assert b["capex"]["rows"][0]["ratio"] == 25.0 and errors == []


def test_build_prefers_the_capex_label_with_the_later_period():
    old = [f for f in CAL if f["end"] <= "2025-12-31"]
    b, _ = build(sec_get=fake_sec({F.OCF_TAG: CAL, F.CAPEX_TAGS[0]: old, F.CAPEX_TAGS[1]: [dict(f, val=f["val"] / 4) for f in CAL]}))
    assert b["capex"]["rows"][0]["period"] == "2026-09-30" and b["capex"]["rows"][0]["ratio"] == 25.0


def test_build_falls_back_to_yahoo_when_the_sec_fails_and_notes_it():
    def cash(sym):
        return {"ocf": s([("2025-12-31", 10e9), ("2026-03-31", 10e9), ("2026-06-30", 10e9), ("2026-09-30", 10e9)]),
                "capex": s([("2025-12-31", -4e9), ("2026-03-31", -4e9), ("2026-06-30", -4e9), ("2026-09-30", -4e9)])}
    b, errors = build(sec_get=fake_sec({}), cash_get=cash)
    assert b["capex"]["rows"][0]["src"] == "yahoo" and b["capex"]["rows"][0]["ratio"] == 40.0
    assert any(e.startswith("sec facts") for e in errors)


def test_build_survives_every_source_failing():
    def boom(*a):
        raise RuntimeError("down")
    b, errors = build(fred={}, fred_get=boom, sec_get=boom, info_get=boom, cash_get=boom, bund_get=boom)
    assert b["liquidity"] is None and b["rates"] is None and b["capex"]["rows"][0]["src"] is None and b["valuation"]["erp"] is None
    assert len(errors) >= 3 and all("down" not in e or len(e) < 160 for e in errors)


def test_build_reports_a_unit_fault_in_liquidity_instead_of_publishing_it():
    walcl, tga, rrp = liq_inputs()
    b, errors = build(fred_get=lambda sid: {"WALCL": walcl * 1000, "WDTGAL": tga, "RRPONTSYD": rrp}[sid])
    assert b["liquidity"] is None and any(e.startswith("liquidity") for e in errors)


def test_build_writes_nothing_json_cannot_hold():
    import json
    b, _ = build()
    text = json.dumps(b)
    assert "NaN" not in text and "Infinity" not in text


# ---------- found on the first real run (9 Dec 2026) ----------
def test_a_company_that_also_reports_trailing_twelve_months_keeps_true_single_quarters():
    # Amazon's cash-flow statement carries three-month, year-to-date and trailing-twelve-month columns
    extra = [fact("2025-10-01", "2026-09-30", 140.0), fact("2026-07-01", "2026-09-30", 40.0), fact("2026-04-01", "2026-06-30", 35.0),
             fact("2025-07-01", "2026-06-30", 130.0), fact("2025-04-01", "2026-03-31", 125.0)]
    t = F.ttm(CAL + extra)
    assert t["ttm"] == 140.0 and t["period"] == "2026-09-30"
    assert t["q"] == [["2025-09-30", 30.0], ["2025-12-31", 35.0], ["2026-03-31", 30.0], ["2026-06-30", 35.0], ["2026-09-30", 40.0]]


def test_bund_values_dated_on_the_run_day_are_left_out_like_every_other_series():
    b, _ = build(bund_get=lambda k: s([("2026-12-08", 3.04), ("2026-12-09", 3.02)]))
    assert b["euro"]["bund2"] == 3.04 and b["euro"]["bund_date"] == "2026-12-08"


# ---------- found by the independent review of phase 2 ----------
def test_a_week_without_the_treasury_account_of_the_same_wednesday_is_left_out():
    walcl, tga, rrp = liq_inputs()
    b = F.net_liquidity(walcl, tga.iloc[:-1], rrp)
    assert b["date"] == "2026-11-25"          # the last week that has all three, not last week's account under this week's date


def test_changes_are_measured_to_the_row_28_and_91_days_earlier_or_not_at_all():
    walcl, tga, rrp = liq_inputs()
    gap = walcl.drop(walcl.index[-3])          # one week missing inside the last four
    b = F.net_liquidity(gap, tga, rrp)
    assert b["d4w"] == 5.0 and b["d13w"] == 14.0
    assert F.net_liquidity(walcl.drop(walcl.index[-5]), tga, rrp)["d4w"] is None


def test_negative_operating_cash_flow_is_named_as_the_reason_for_no_ratio():
    r = F.capex_row("X", {"period": "2026-09-30", "ttm": -5e9, "q": []}, {"period": "2026-09-30", "ttm": 50e9, "q": []}, 1e12, None, None)
    assert r["ratio"] is None and r["nm"] == "negative"


def test_a_ratio_above_1000_per_cent_is_not_given_as_a_figure():
    r = F.capex_row("X", {"period": "2026-09-30", "ttm": 0.04e9, "q": []}, {"period": "2026-09-30", "ttm": 20e9, "q": []}, 1e12, None, None)
    assert r["ratio"] is None and r["nm"] == "tiny"


def test_an_ordinary_row_has_no_such_note():
    r = F.capex_row("X", {"period": "2026-09-30", "ttm": 100e9, "q": []}, {"period": "2026-09-30", "ttm": 50e9, "q": []}, 1e12, None, None)
    assert r["nm"] is None and r["ratio"] == 50.0


def test_the_2_per_cent_flag_uses_the_unrounded_difference():
    r = F.capex_row("X", {"period": "2026-09-30", "ttm": 100e9, "q": []}, {"period": "2026-09-30", "ttm": 50e9, "q": []}, 1e12,
                    {"period": "2026-09-30", "ttm": 102.04e9}, {"period": "2026-09-30", "ttm": 50e9})
    assert r["check_pct"] == 2.0 and r["warn"] is True


def test_euro_block_dates_the_deposit_rate():
    e = F.euro_block({"ecb": s([("2026-12-08", 2.5)])}, None, None)
    assert e["dfr_date"] == "2026-12-08"


def test_a_yahoo_summary_that_fails_once_is_asked_for_again():
    calls = {}
    def flaky(sym):
        calls[sym] = calls.get(sym, 0) + 1
        if calls[sym] == 1:
            raise TimeoutError()
        return dict(INFO.get(sym, {}))
    b, errors = build(info_get=flaky)
    assert b["valuation"]["erp"]["pe_ttm"] == 22.0 and errors == [] and calls["SPY"] == 2


def test_a_yahoo_summary_that_fails_twice_is_noted_once():
    def dead(sym):
        raise TimeoutError()
    b, errors = build(info_get=dead)
    assert b["valuation"]["funds"] == [] and errors.count("yahoo info SPY: TimeoutError") == 1


def test_adtech_block_turns_ratios_into_percent_and_skips_missing_companies():
    info = {"TTD": {"marketCap": 6.95e9, "forwardPE": 12.3, "enterpriseToRevenue": 2.1, "revenueGrowth": -0.005, "operatingMargins": 0.188,
                    "freeCashflow": 6e8, "totalRevenue": 2.4e9}, "XLC": {"trailingPE": 17.5}}
    b = F.adtech_block(info, dt.date(2026, 12, 10))
    assert [r["sym"] for r in b["stocks"]] == ["TTD"]
    r = b["stocks"][0]
    assert r["mcap"] == 6.95 and r["rev_g"] == -0.5 and r["om"] == 18.8 and r["fcf_m"] == 25.0 and r["pe_ttm"] is None
    assert b["funds"] == [{"sym": "XLC", "pe_ttm": 17.5}]
