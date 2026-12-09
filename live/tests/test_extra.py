import datetime as dt

import pandas as pd
import pytest

from live import extra


def _weekly(values, end="2026-12-04"):
    idx = pd.date_range(end=end, periods=len(values), freq="W-FRI")
    return pd.Series(values, index=idx, dtype=float)


def test_rel_stats_recovers_beta_and_correlation():
    basket = _weekly([1.0, -2.0, 3.0, -1.0, 0.5, 2.0, -3.0, 1.5])
    asset = basket * 0.5
    st = extra.rel_stats(asset, basket, weeks=8)
    assert st["beta"] == pytest.approx(0.5, abs=0.01)
    assert st["corr"] == pytest.approx(1.0, abs=0.01)
    assert st["n"] == 8


def test_rel_stats_is_empty_when_history_is_too_short():
    basket = _weekly([1.0, -2.0, 3.0])
    assert extra.rel_stats(basket, basket, weeks=52) == {"corr": None, "beta": None, "n": 3}


def test_worst_weeks_are_the_most_negative_basket_weeks():
    basket = _weekly([1.0, -5.0, 3.0, -8.0, 0.5, -2.0])
    worst = extra.worst_weeks(basket, n=2, lookback=6)
    assert [d.strftime("%Y-%m-%d") for d in worst] == ["2026-11-20", "2026-11-06"]


def test_avg_in_weeks_averages_the_asset_on_those_dates():
    basket = _weekly([1.0, -5.0, 3.0, -8.0, 0.5, -2.0])
    asset = _weekly([0.0, -1.0, 0.0, -3.0, 0.0, 0.0])
    assert extra.avg_in_weeks(asset, extra.worst_weeks(basket, n=2, lookback=6)) == -2.0


def test_weekly_returns_drop_the_unfinished_week():
    # sessions end on Monday 7 Dec 2026, so the week labelled 11 Dec is unfinished
    idx = pd.bdate_range("2026-11-02", "2026-12-07")
    s = pd.Series(range(100, 100 + len(idx)), index=idx, dtype=float)
    w = extra.weekly_returns(s)
    assert w.index[-1].strftime("%Y-%m-%d") == "2026-12-04"
    assert w.iloc[-1] == pytest.approx((s["2026-12-04"] / s["2026-11-27"] - 1) * 100)


def test_weekly_returns_keep_a_week_that_ended_on_friday():
    idx = pd.bdate_range("2026-11-02", "2026-12-04")
    s = pd.Series(range(100, 100 + len(idx)), index=idx, dtype=float)
    assert extra.weekly_returns(s).index[-1].strftime("%Y-%m-%d") == "2026-12-04"


def test_high_low_reports_the_52_week_extremes_and_their_dates():
    idx = pd.bdate_range("2026-01-01", periods=10)
    s = pd.Series([5, 6, 9, 7, 4, 3, 6, 8, 7, 6], index=idx, dtype=float)
    hl = extra.high_low(s)
    assert hl == {"hi": 9.0, "hi_date": idx[2].strftime("%Y-%m-%d"), "lo": 3.0, "lo_date": idx[5].strftime("%Y-%m-%d"), "from_hi": round((6 / 9 - 1) * 100, 2)}


def test_change_since_uses_the_last_close_on_or_before_the_date():
    idx = pd.to_datetime(["2026-10-27", "2026-10-28", "2026-10-30", "2026-12-07"])
    s = pd.Series([100.0, 110.0, 120.0, 99.0], index=idx)
    assert extra.change_since(s, dt.date(2026, 10, 29)) == -10.0
    assert extra.change_since(s, dt.date(2026, 10, 1)) is None


def test_trailing_yield_sums_twelve_months_of_distributions():
    divs = pd.Series([0.05, 0.05, 0.05, 0.05, 0.05], index=pd.to_datetime(["2025-09-15", "2025-12-16", "2026-03-16", "2026-06-15", "2026-09-15"]))
    assert extra.trailing_yield(divs, 10.0, dt.date(2026, 12, 8)) == 2.0
    assert extra.trailing_yield(divs.iloc[:0], 10.0, dt.date(2026, 12, 8)) == 0.0


def test_basket_index_peak_is_found_inside_the_lookback():
    idx = pd.bdate_range("2026-09-01", periods=6)
    a = pd.Series([100, 110, 120, 90, 80, 85], index=idx, dtype=float)
    b = pd.Series([50, 55, 60, 45, 40, 42.5], index=idx, dtype=float)
    peak, level = extra.basket_peak({"A": a, "B": b}, sessions=6)
    assert peak == idx[2].date()
    assert level.iloc[-1] == pytest.approx(85.0)


FORM4 = """<?xml version="1.0"?>
<ownershipDocument>
  <documentType>4</documentType>
  <periodOfReport>2026-05-20</periodOfReport>
  <issuer><issuerTradingSymbol>EVC</issuerTradingSymbol></issuer>
  <reportingOwner>
    <reportingOwnerId><rptOwnerName>ZEVNIK PAUL A</rptOwnerName></reportingOwnerId>
    <reportingOwnerRelationship><isDirector>1</isDirector><isOfficer>0</isOfficer><isTenPercentOwner>0</isTenPercentOwner></reportingOwnerRelationship>
  </reportingOwner>
  <aff10b5One>0</aff10b5One>
  <nonDerivativeTable>
    <nonDerivativeTransaction>
      <securityTitle><value>Class A common stock</value></securityTitle>
      <transactionDate><value>2026-05-20</value></transactionDate>
      <transactionCoding><transactionCode>S</transactionCode></transactionCoding>
      <transactionAmounts>
        <transactionShares><value>324686</value></transactionShares>
        <transactionPricePerShare><value>9.6672</value></transactionPricePerShare>
        <transactionAcquiredDisposedCode><value>D</value></transactionAcquiredDisposedCode>
      </transactionAmounts>
      <postTransactionAmounts><sharesOwnedFollowingTransaction><value>2107582</value></sharesOwnedFollowingTransaction></postTransactionAmounts>
      <ownershipNature><directOrIndirectOwnership><value>I</value></directOrIndirectOwnership></ownershipNature>
    </nonDerivativeTransaction>
    <nonDerivativeHolding><securityTitle><value>Class A common stock</value></securityTitle></nonDerivativeHolding>
  </nonDerivativeTable>
</ownershipDocument>"""


def test_parse_form4_reads_an_open_market_sale():
    rows = extra.parse_form4(FORM4)
    assert rows == [{"date": "2026-05-20", "who": "Zevnik Paul A", "role": "Director", "code": "S", "shares": 324686.0, "price": 9.6672,
                     "value": round(324686 * 9.6672), "ad": "D", "after": 2107582.0, "plan": False, "indirect": True}]


def test_parse_form4_names_an_officer_by_title_and_flags_a_trading_plan():
    xml = FORM4.replace("<isDirector>1</isDirector><isOfficer>0</isOfficer>", "<isDirector>0</isDirector><isOfficer>1</isOfficer><officerTitle>President and COO</officerTitle>").replace("<aff10b5One>0</aff10b5One>", "<aff10b5One>1</aff10b5One>")
    row = extra.parse_form4(xml)[0]
    assert row["role"] == "President and COO"
    assert row["plan"] is True


def test_parse_form4_returns_nothing_for_broken_xml():
    assert extra.parse_form4("<ownershipDocument><broken>") == []


def test_raw_doc_strips_the_stylesheet_folder():
    assert extra.raw_doc("xslF345X05/wk-form4_1700000000.xml") == "wk-form4_1700000000.xml"
    assert extra.raw_doc("form4.xml") == "form4.xml"


def test_filing_rows_build_links_and_keep_the_newest_first():
    sub = {"filings": {"recent": {"accessionNumber": ["0001193125-26-449765", "0001245883-26-000003"], "filingDate": ["2026-11-05", "2026-09-04"],
                                 "form": ["8-K", "4"], "primaryDocument": ["evc-20261105.htm", "xslF345X05/form4.xml"],
                                 "primaryDocDescription": ["8-K", "FORM 4"], "items": ["2.02,9.01", ""]}}}
    rows = extra.filing_rows(sub, 1109116, limit=5)
    assert rows[0] == {"form": "8-K", "date": "2026-11-05", "desc": "Results of operations (2.02)", "url": "https://www.sec.gov/Archives/edgar/data/1109116/000119312526449765/evc-20261105.htm",
                       "acc": "0001193125-26-449765", "doc": "evc-20261105.htm"}
    assert rows[1]["form"] == "4" and rows[1]["doc"] == "xslF345X05/form4.xml"


def test_universe_ids_are_unique_and_grouped():
    ids = [u["id"] for u in extra.UNIVERSE]
    assert len(ids) == len(set(ids))
    assert {u["grp"] for u in extra.UNIVERSE} >= {"evc", "adtech", "media", "equity", "dividend", "bond", "cash", "sector", "lender", "bank"}


def test_first_series_takes_the_first_candidate_that_has_data():
    calls = []
    def fake(sid):
        calls.append(sid)
        if sid == "BAD":
            raise ValueError("no such series")
        return pd.Series([1.0], index=pd.to_datetime(["2026-11-01"])) if sid == "GOOD" else pd.Series(dtype=float)
    sid, s = extra.first_series(["BAD", "EMPTY", "GOOD", "NEVER"], fake)
    assert sid == "GOOD" and len(s) == 1
    assert calls == ["BAD", "EMPTY", "GOOD"]


def test_first_series_returns_none_when_no_candidate_has_data():
    assert extra.first_series(["A"], lambda sid: pd.Series(dtype=float)) == (None, None)


def test_pick_series_prefers_a_monthly_series_whose_title_has_every_word():
    found = [{"id": "X1", "title": "Total Construction Spending: Office", "frequency_short": "M"},
             {"id": "X2", "title": "Total Private Construction Spending: Data Center in the United States", "frequency_short": "A"},
             {"id": "X3", "title": "Total Private Construction Spending: Data Center in the United States", "frequency_short": "M"}]
    assert extra.pick_series(found, must=("data center", "private"), freq="M") == "X3"
    assert extra.pick_series(found, must=("warehouse",), freq="M") is None


class FakeResp:
    def __init__(self, js=None, text=""):
        self._js, self.text = js, text

    def json(self):
        return self._js


def test_sec_block_reads_form4s_from_the_raw_xml_and_lists_other_filings():
    import json
    sub = {"name": "ENTRAVISION COMMUNICATIONS CORP", "filings": {"recent": {
        "accessionNumber": ["0001193125-26-449765", "0001245883-26-000003", "0001245883-25-000001"],
        "filingDate": ["2026-11-05", "2026-05-21", "2025-01-10"], "form": ["8-K", "4", "4"],
        "primaryDocument": ["evc-20261105.htm", "xslF345X05/form4.xml", "xslF345X05/old.xml"],
        "primaryDocDescription": ["8-K", "FORM 4", "FORM 4"], "items": ["2.02,9.01", "", ""]}}}
    seen = []
    def getter(url, ua):
        seen.append((url, ua))
        return FakeResp(js=sub) if "submissions" in url else FakeResp(text=FORM4)
    errors = []
    out = extra.sec_block(1109116, "Example Person person@example.org", dt.date(2026, 12, 8), errors, getter)
    assert seen[0] == ("https://data.sec.gov/submissions/CIK0001109116.json", "Example Person person@example.org")
    # the raw XML is read, not the styled page, and the 2025 filing is outside the window
    assert [u for u, _ in seen[1:]] == ["https://www.sec.gov/Archives/edgar/data/1109116/000124588326000003/form4.xml"]
    assert [f["form"] for f in out["filings"]] == ["8-K"]
    assert out["insider"][0]["code"] == "S" and out["insider"][0]["filed"] == "2026-05-21"
    assert out["insider"][0]["url"].endswith("xslF345X05/form4.xml")
    assert out["form4_filings"] == 1 and errors == []
    assert "person@example.org" not in json.dumps(out)


def test_sec_block_reports_a_failure_instead_of_raising():
    def getter(url, ua):
        raise TimeoutError()
    errors = []
    assert extra.sec_block(1109116, "x", dt.date(2026, 12, 8), errors, getter) == {}
    assert errors == ["sec submissions: TimeoutError"]


def _frame(days=320):
    idx = pd.bdate_range(end="2026-12-07", periods=days)
    close = pd.Series([100.0 + i * 0.5 for i in range(days)], index=idx)
    div = pd.Series(0.0, index=idx)
    div.iloc[::60] = 1.0
    return pd.DataFrame({"Close": close, "Adj Close": close * 2, "Dividends": div, "Volume": 1000.0})


ARGS = (dt.date(2026, 10, 30), dt.date(2026, 12, 8), dt.date(2026, 10, 1), dt.date(2026, 1, 1))


def test_asset_record_measures_changes_and_carries_daily_paths_only_when_asked():
    df = _frame()
    basket_w = extra.weekly_returns(df["Close"]) * 2
    u = {"id": "X", "sym": "X.DE", "name": "X fund", "grp": "bond", "ccy": "EUR", "paths": False}
    rec = extra.asset_record(u, df, basket_w, extra.worst_weeks(basket_w, 3), *ARGS)
    close = df["Close"]
    assert rec["last"] == close.iloc[-1] and rec["last_date"] == "2026-12-07" and rec["ccy"] == "EUR"
    assert rec["ch"]["y"] == round((close.iloc[-1] / close.iloc[-2] - 1) * 100, 2)
    assert rec["pk"] == round((close.iloc[-1] / close[:"2026-10-30"].iloc[-1] - 1) * 100, 2)
    assert rec["c52"] == 1.0 and rec["b52"] == 0.5
    assert rec["yld"] == round(5.0 / close.iloc[-1] * 100, 2)
    assert rec["weekly"][-1][0] == "2026-12-11" and "daily" not in rec       # weekly closes for every asset: a period can start on any date
    assert rec["ch"]["so"] == rec["so"] and {"m3", "m6", "y1"} <= set(rec["ch"])
    rec = extra.asset_record(dict(u, paths=True), df, basket_w, [], *ARGS)
    assert len(rec["daily"]) == 70 and rec["weekly"][-1][0] == "2026-12-11"


def test_asset_record_leaves_out_the_session_of_the_run_day():
    df = _frame()
    df.loc[pd.Timestamp("2026-12-08")] = [999.0, 1998.0, 0.0, 1000.0]
    u = {"id": "X", "sym": "X", "name": "X", "grp": "bond", "ccy": "USD", "paths": False}
    rec = extra.asset_record(u, df, extra.weekly_returns(df["Close"]), [], *ARGS)
    assert rec["last_date"] == "2026-12-07" and rec["last"] < 999


def test_evc_detail_gives_the_52_week_range_volume_and_dividends():
    df = _frame()
    d = extra.evc_detail(df, dt.date(2026, 12, 8))
    close = df["Close"]
    assert d["hi52"] == close.iloc[-1] and d["from_hi"] == 0.0 and d["hi52_date"] == "2026-12-07"
    assert d["lo52"] == close[close.index > pd.Timestamp("2025-12-07")].iloc[0] and d["lo52_date"] == "2025-12-08"      # one calendar year back
    assert d["vol20"] == 1000 and d["prev"] == close.iloc[-2]
    assert d["divs"][-1][1] == 1.0 and len(d["close260"]) == 260


def test_basket_weekly_averages_members_and_drops_weeks_with_too_few():
    idx = pd.bdate_range("2026-10-05", "2026-12-04")
    a = pd.Series([100 * 1.01 ** i for i in range(len(idx))], index=idx)
    b = pd.Series([50 * 0.99 ** i for i in range(len(idx))], index=idx)["2026-11-02":]   # listed later
    w = extra.basket_weekly({"A": a, "B": b}, min_members=2)
    wa, wb = extra.weekly_returns(a), extra.weekly_returns(b)
    assert w.index[0] == wb.index[0]
    assert w.iloc[-1] == pytest.approx((wa.iloc[-1] + wb.iloc[-1]) / 2)
    assert len(extra.basket_weekly({"A": a, "B": b}, min_members=1)) == len(wa)


def _monthly_payer(recorded_this_month=False, per_year=12):
    """A fund at 100 that pays 0.30 on the first session of each month; the price drops by the payout on that day and recovers by month end."""
    idx = pd.bdate_range("2025-10-01", "2026-12-07")
    close, div = pd.Series(100.0, index=idx), pd.Series(0.0, index=idx)
    months = sorted(set((d.year, d.month) for d in idx))
    for n, (y, m) in enumerate(months):
        if per_year == 4 and m % 3 != 0:
            continue
        first = idx[(idx.year == y) & (idx.month == m)][0]
        last_month = (y, m) == months[-1]
        if not last_month or recorded_this_month:
            div[first] = 0.30
        if last_month:
            close[idx >= first] = 99.70
    return pd.DataFrame({"Close": close, "Adj Close": close.copy(), "Dividends": div, "Volume": 1000.0})


def test_pending_distribution_is_estimated_for_a_monthly_payer_whose_payout_is_not_recorded_yet():
    df = _monthly_payer()
    assert extra.pending_distribution(df) == (pd.Timestamp("2026-12-01"), 0.30)


def test_no_pending_distribution_once_it_is_recorded_or_for_quarterly_payers():
    assert extra.pending_distribution(_monthly_payer(recorded_this_month=True)) is None
    assert extra.pending_distribution(_monthly_payer(per_year=4)) is None


def test_no_pending_distribution_in_the_first_sessions_of_a_month():
    df = _monthly_payer()
    assert extra.pending_distribution(df[:"2026-12-02"]) is None


def test_asset_record_adds_the_estimated_distribution_back():
    df = _monthly_payer()
    u = {"id": "X", "sym": "X", "name": "Bills", "grp": "cash", "ccy": "USD", "paths": False}
    rec = extra.asset_record(u, df, extra.weekly_returns(df["Close"]), [], *ARGS)
    assert rec["est_div"] == ["2026-12-01", 0.3]
    assert rec["ch"]["m"] == pytest.approx(0.0, abs=0.01)       # without the estimate this would read -0.30
    assert rec["yld"] == pytest.approx(12 * 0.30 / 99.70 * 100, abs=0.02)


def test_value_at_close_multiplies_all_share_classes_by_the_last_close():
    info = {"impliedSharesOutstanding": 92_000_000, "marketCap": 9.0e8, "currentPrice": 9.65}
    assert extra.value_at_close(info, 9.22) == {"shares": 92_000_000, "value": 848_240_000}


def test_value_at_close_derives_the_share_count_when_yahoo_omits_it():
    assert extra.value_at_close({"marketCap": 9.65e8, "currentPrice": 9.65}, 9.22) == {"shares": 100_000_000, "value": 922_000_000}


def test_value_at_close_is_none_without_a_share_count_or_a_close():
    assert extra.value_at_close({"marketCap": 9.0e8}, 9.22) is None
    assert extra.value_at_close({"impliedSharesOutstanding": 92_000_000}, None) is None


def test_yahoo_profile_keeps_the_fields_needed_for_the_value_at_close(monkeypatch):
    import yfinance

    class Fake:
        info = {"marketCap": 9.0e8, "impliedSharesOutstanding": 92_000_000, "currentPrice": 9.65, "longBusinessSummary": "text", "companyOfficers": [{"name": "n"}]}
        calendar = {}
        institutional_holders = None

    monkeypatch.setattr(yfinance, "Ticker", lambda sym: Fake())
    errors = []
    assert extra.yahoo_profile("EVC", errors)["info"] == {"marketCap": 9.0e8, "impliedSharesOutstanding": 92_000_000, "currentPrice": 9.65}
    assert errors == []


def test_worst_stats_gives_the_median_and_how_many_weeks_fell():
    idx = pd.date_range("2026-01-02", periods=6, freq="W-FRI")
    asset = pd.Series([-8.0, -6.0, 1.0, 48.0, 22.0, -4.0], index=idx)
    # the average of these is +8.83, which says the opposite of what usually happened
    assert extra.worst_stats(asset, list(idx)) == {"med": -1.5, "down": 3, "n": 6}


def test_worst_stats_skips_weeks_without_a_return_and_is_none_when_nothing_is_left():
    idx = pd.date_range("2026-01-02", periods=4, freq="W-FRI")
    asset = pd.Series([-2.0, 4.0], index=idx[:2])
    assert extra.worst_stats(asset, list(idx)) == {"med": 1.0, "down": 1, "n": 2}
    assert extra.worst_stats(asset, []) is None


def test_asset_record_reports_the_typical_move_in_the_worst_weeks():
    df = _frame()
    basket_w = extra.weekly_returns(df["Close"]) * 2
    worst = extra.worst_weeks(basket_w, 5)
    u = {"id": "X", "sym": "X", "name": "X", "grp": "bond", "ccy": "USD", "paths": False}
    rec = extra.asset_record(u, df, basket_w, worst, *ARGS)
    own = sorted(extra.weekly_returns(df["Close"])[d] for d in worst)
    assert rec["worst_med"] == round(own[2], 2) and rec["worst_dn"] == sum(1 for x in own if x < 0) and rec["worst_n"] == 5


def test_weeks_table_lines_the_asset_up_with_the_basket_week_by_week():
    idx = pd.date_range("2026-01-02", periods=3, freq="W-FRI")
    basket, asset = pd.Series([-9.0, -5.0, 2.0], index=idx), pd.Series([-3.0, 40.0], index=idx[:2])
    assert extra.weeks_table(asset, basket, [idx[0], idx[1], idx[2]]) == [["2026-01-02", -9.0, -3.0], ["2026-01-09", -5.0, 40.0], ["2026-01-16", 2.0, None]]


def _level(values, start="2026-01-01"):
    return pd.Series(values, index=pd.bdate_range(start, periods=len(values)), dtype=float)


def test_sell_off_start_is_the_second_high_when_the_basket_came_back_near_its_peak():
    lv = _level([90, 100, 95, 82, 80] + [85] * 12 + [96, 98, 97, 90, 75, 72])
    assert extra.sell_off_start(lv) == lv.index[18].date()      # the 98, two per cent below the 100, not the 100 itself


def test_sell_off_start_is_the_peak_when_the_recovery_fell_short():
    lv = _level([90, 100, 95, 82, 80] + [85] * 12 + [90, 92, 91, 85, 75, 72])
    assert extra.sell_off_start(lv) == lv.index[1].date()


def test_sell_off_start_is_the_peak_when_prices_only_fell_from_it():
    lv = _level([90, 95, 100, 99, 90, 80, 70])
    assert extra.sell_off_start(lv) == lv.index[2].date()


def test_sell_off_start_ignores_near_high_days_that_belong_to_the_first_peak():
    lv = _level([100, 99, 98] + [80] * 15 + [97.5, 90, 70])
    assert extra.sell_off_start(lv) == lv.index[18].date()


def test_change_between_uses_the_last_close_on_or_before_each_date():
    s = pd.Series([100.0, 110.0, 99.0, 121.0], index=pd.to_datetime(["2026-06-22", "2026-07-29", "2026-10-06", "2026-12-07"]))
    assert extra.change_between(s, dt.date(2026, 6, 22), dt.date(2026, 10, 6)) == -1.0
    assert extra.change_between(s, dt.date(2026, 6, 23), dt.date(2026, 10, 7)) == -1.0
    assert extra.change_between(s, dt.date(2026, 1, 1), dt.date(2026, 10, 6)) is None


def test_high_low_looks_back_one_calendar_year_not_252_sessions():
    idx = pd.to_datetime(["2025-12-05", "2025-12-08", "2026-02-17", "2026-06-29", "2026-12-07"])
    hl = extra.high_low(pd.Series([2.73, 2.90, 2.86, 13.48, 9.22], index=idx))
    assert hl["lo"] == 2.86 and hl["lo_date"] == "2026-02-17" and hl["hi"] == 13.48      # 5 Dec 2025 is 367 days back


def test_sec_block_counts_a_transaction_once_when_its_form_4_was_amended():
    sub = {"name": "X", "filings": {"recent": {
        "accessionNumber": ["0001193125-26-000002", "0001193125-26-000001"], "filingDate": ["2026-01-23", "2026-01-20"], "form": ["4/A", "4"],
        "primaryDocument": ["xslF345X05/a.xml", "xslF345X05/o.xml"], "primaryDocDescription": ["FORM 4/A", "FORM 4"], "items": ["", ""]}}}
    def getter(url, ua):
        return FakeResp(js=sub) if "submissions" in url else FakeResp(text=FORM4)
    out = extra.sec_block(1109116, "Example Person person@example.org", dt.date(2026, 12, 8), [], getter)
    assert len(out["insider"]) == len(extra.parse_form4(FORM4)) and out["form4_filings"] == 2
    assert all(r["amended"] and r["filed"] == "2026-01-23" for r in out["insider"])      # the amendment is the one kept


def test_asset_record_measures_the_change_since_the_sell_off_began_and_dates_its_high():
    df = _frame()
    u = {"id": "X", "sym": "X", "name": "X", "grp": "bond", "ccy": "USD", "paths": False}
    close = df["Close"][df.index < "2026-12-08"]
    rec = extra.asset_record(u, df, extra.weekly_returns(df["Close"]), [], *ARGS, start=dt.date(2026, 11, 13))
    assert rec["so"] == round((close.iloc[-1] / close[:"2026-11-13"].iloc[-1] - 1) * 100, 2)
    assert rec["hi_date"] == close[close.index > close.index[-1] - pd.Timedelta(days=365)].idxmax().strftime("%Y-%m-%d")
    assert extra.asset_record(u, df, extra.weekly_returns(df["Close"]), [], *ARGS)["so"] is None


def test_yahoo_info_keeps_the_estimate_flag_but_no_other_true_or_false(monkeypatch):
    import yfinance

    class Fake:
        info = {"isEarningsDateEstimate": False, "earningsTimestampStart": 1802293200, "trailingPE": True, "longName": "text"}

    monkeypatch.setattr(yfinance, "Ticker", lambda sym: Fake())
    errors = []
    got = extra.yahoo_info("APP", ("isEarningsDateEstimate", "earningsTimestampStart", "trailingPE", "longName"), errors)
    assert got == {"isEarningsDateEstimate": False, "earningsTimestampStart": 1802293200} and errors == []
