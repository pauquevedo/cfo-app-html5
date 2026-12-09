"""Phase 3: Entravision's short-interest record, debt from SEC facts, and the ad-tech cohort's results dates. Fixed data, no network."""
import datetime as dt
import json

import pytest

from live import evc as V

TS = lambda iso: int(dt.datetime.fromisoformat(iso).replace(tzinfo=dt.timezone.utc).timestamp())


# ---------- short interest ----------
INFO = {"sharesShort": 7222444, "sharesShortPriorMonth": 7384517, "shortPercentOfFloat": 0.16290002, "shortRatio": 4.86, "floatShares": 64939589,
        "dateShortInterest": TS("2026-11-13T00:00:00"), "sharesShortPreviousMonthDate": TS("2026-10-15T00:00:00")}


def test_short_rows_give_the_current_and_the_prior_settlement_date():
    rows = V.short_rows(INFO)
    assert rows == [{"date": "2026-10-15", "shares": 7384517, "pct_float": None, "days": None},
                    {"date": "2026-11-13", "shares": 7222444, "pct_float": 16.29, "days": 4.86}]


def test_short_rows_without_a_date_give_nothing():
    assert V.short_rows({"sharesShort": 5}) == [] and V.short_rows({}) == [] and V.short_rows(None) == []


def test_merge_adds_new_dates_and_keeps_the_record_sorted():
    old = [{"date": "2026-09-30", "shares": 7500000, "pct_float": 16.9, "days": 5.1}]
    out = V.merge_short(old, V.short_rows(INFO))
    assert [r["date"] for r in out] == ["2026-09-30", "2026-10-15", "2026-11-13"]


def test_merge_never_overwrites_a_figure_already_on_file_but_fills_a_missing_one():
    old = [{"date": "2026-10-15", "shares": 7384517, "pct_float": 17.1, "days": 5.0}]
    new = [{"date": "2026-10-15", "shares": 9999999, "pct_float": None, "days": None}]
    assert V.merge_short(old, new) == old
    old2 = [{"date": "2026-10-15", "shares": 7384517, "pct_float": None, "days": None}]
    new2 = [{"date": "2026-10-15", "shares": 7384517, "pct_float": 17.1, "days": 5.0}]
    assert V.merge_short(old2, new2) == new2


def test_merge_ignores_rows_without_shares():
    assert V.merge_short([], [{"date": "2026-11-13", "shares": None, "pct_float": None, "days": None}]) == []


def test_short_history_file_round_trip(tmp_path):
    p = tmp_path / "evc_short_history.json"
    rows = V.update_short_history(p, INFO)
    assert len(rows) == 2 and json.loads(p.read_text()) == rows
    assert V.update_short_history(p, INFO) == rows                                # the same reading twice adds nothing


def test_a_broken_history_file_is_not_overwritten(tmp_path):
    p = tmp_path / "evc_short_history.json"
    p.write_text("{not json")
    with pytest.raises(ValueError):
        V.update_short_history(p, INFO)
    assert p.read_text() == "{not json"


# ---------- debt and cash from the SEC's company facts ----------
def fact(end, val, start=None, form="10-Q", filed="2026-11-05"):
    f = {"end": end, "val": val, "form": form, "filed": filed}
    if start:
        f["start"] = start
    return f


def facts(**tags):
    return {"facts": {"us-gaap": {t: {"units": {"USD": v}} for t, v in tags.items()}}}


FACTS = facts(
    LongTermDebtCurrent=[fact("2026-06-30", 20e6, filed="2026-08-10"), fact("2026-09-30", 20e6)],
    LongTermDebtNoncurrent=[fact("2026-06-30", 137.27e6, filed="2026-08-10"), fact("2026-09-30", 132.344e6)],
    CashAndCashEquivalentsAtCarryingValue=[fact("2026-06-30", 80.794e6, filed="2026-08-10"), fact("2026-09-30", 87.349e6)],
    MarketableSecuritiesCurrent=[fact("2026-09-30", 2.355e6)],
    RepaymentsOfDebt=[fact("2026-03-31", 5e6, "2026-01-01", filed="2026-05-05"), fact("2026-06-30", 10e6, "2026-01-01", filed="2026-08-10"),
                      fact("2026-09-30", 15e6, "2026-01-01"), fact("2025-09-30", 15e6, "2025-01-01", filed="2025-11-04")],
    InterestExpense=[fact("2026-09-30", 9.516e6, "2026-01-01"), fact("2026-09-30", 3.055e6, "2026-07-01")],
)


def test_debt_block_reads_the_latest_balance_sheet():
    b = V.debt_block(FACTS)
    assert b["period"] == "2026-09-30" and b["filed"] == "2026-11-05" and b["form"] == "10-Q" and b["src"] == "sec"
    assert b["debt"] == 152.344 and b["cash"] == 87.349 and b["securities"] == 2.355 and b["net"] == 64.995


def test_debt_block_gives_the_repayment_of_the_latest_quarter_and_of_the_year_to_date():
    b = V.debt_block(FACTS)
    assert b["repaid_ytd"] == 15.0 and b["repaid_q"] == 5.0 and b["interest_q"] == 3.055 and b["interest_ytd"] == 9.516


def test_debt_block_falls_back_to_total_long_term_debt():
    f = facts(LongTermDebt=[fact("2025-12-31", 167.7e6, form="10-K", filed="2026-03-05")],
              CashAndCashEquivalentsAtCarryingValue=[fact("2025-12-31", 59.439e6, form="10-K", filed="2026-03-05")])
    b = V.debt_block(f)
    assert b["period"] == "2025-12-31" and b["debt"] == 167.7 and b["net"] == 108.261 and b["repaid_q"] is None


def test_debt_and_cash_from_different_dates_are_not_combined():
    f = facts(LongTermDebtCurrent=[fact("2026-09-30", 20e6)], LongTermDebtNoncurrent=[fact("2026-09-30", 132.344e6)],
              CashAndCashEquivalentsAtCarryingValue=[fact("2026-06-30", 80.794e6)])
    b = V.debt_block(f)
    assert b["debt"] == 152.344 and b["cash"] is None and b["net"] is None


def test_a_current_part_without_its_long_term_part_is_not_called_total_debt():
    f = facts(LongTermDebtCurrent=[fact("2026-09-30", 20e6)], CashAndCashEquivalentsAtCarryingValue=[fact("2026-09-30", 87.349e6)])
    assert V.debt_block(f) is None


def test_a_later_filing_for_the_same_date_replaces_the_earlier_figure():
    f = facts(LongTermDebtCurrent=[fact("2026-09-30", 20e6), fact("2026-09-30", 21e6, filed="2027-03-05", form="10-K")],
              LongTermDebtNoncurrent=[fact("2026-09-30", 132.344e6)], CashAndCashEquivalentsAtCarryingValue=[fact("2026-09-30", 87.349e6)])
    assert V.debt_block(f)["debt"] == 153.344


def test_no_facts_gives_none():
    assert V.debt_block({}) is None and V.debt_block(None) is None and V.debt_block({"facts": {}}) is None


# ---------- the ad-tech cohort's results dates ----------
def test_cohort_dates_are_read_in_new_york_time():
    info = {"META": {"earningsTimestampStart": TS("2027-01-27T21:00:00"), "isEarningsDateEstimate": True, "earningsTimestamp": TS("2026-10-21T20:00:00")},
            "U": {"earningsTimestampStart": TS("2027-02-10T13:30:00"), "isEarningsDateEstimate": False, "earningsTimestamp": TS("2026-11-05T13:30:00")},
            "APP": {"earningsTimestampStart": TS("2027-02-11T02:00:00"), "earningsTimestamp": TS("2026-11-04T21:00:00")}}
    rows = V.cohort(info, ("META", "U", "APP", "TTD"), dt.date(2026, 12, 9))
    assert rows == [{"sym": "META", "next": "2027-01-27", "est": True, "last": "2026-10-21"},
                    {"sym": "U", "next": "2027-02-10", "est": False, "last": "2026-11-05"},
                    {"sym": "APP", "next": "2027-02-10", "est": True, "last": "2026-11-04"},       # 02:00 UTC on 11 Feb is 9 pm on 10 Feb in New York
                    {"sym": "TTD", "next": None, "est": None, "last": None}]


def test_a_next_date_already_past_is_dropped():
    rows = V.cohort({"CRTO": {"earningsTimestampStart": TS("2026-11-04T13:30:00"), "earningsTimestamp": TS("2026-11-04T13:30:00")}}, ("CRTO",), dt.date(2026, 12, 9))
    assert rows == [{"sym": "CRTO", "next": None, "est": None, "last": "2026-11-04"}]


# ---------- the dated reference for the first light ----------
def test_erp_reference_is_read_from_the_dated_research_file(tmp_path):
    p = tmp_path / "analysis.json"
    p.write_text(json.dumps({"ref": {"val": [{"k": "fpe", "v": 17.5}, {"k": "erp", "v": -1.14, "median": 1.63, "date": "2026-09-30"}]}}))
    assert V.erp_reference(p) == {"now": -1.14, "median": 1.63, "date": "2026-09-30"}


@pytest.mark.parametrize("content", ["", "{}", '{"ref": {"val": [{"k": "fpe"}]}}', "not json", '{"ref": {"val": [{"k": "erp", "v": "x", "median": 1, "date": "2026-09-30"}]}}'])
def test_a_missing_or_malformed_reference_gives_none(tmp_path, content):
    p = tmp_path / "analysis.json"
    p.write_text(content)
    assert V.erp_reference(p) is None
    assert V.erp_reference(tmp_path / "absent.json") is None and V.erp_reference(None) is None


# ---------- review of phase 3 ----------
def test_cohort_never_gives_a_last_results_date_after_the_run():
    # once a company confirms its date, Yahoo's earningsTimestamp can point at the coming results, not the last ones
    rows = V.cohort({"APP": {"earningsTimestampStart": TS("2027-02-10T21:00:00"), "isEarningsDateEstimate": False, "earningsTimestamp": TS("2027-02-10T21:00:00")}},
                    ("APP",), dt.date(2026, 12, 9))
    assert rows == [{"sym": "APP", "next": "2027-02-10", "est": False, "last": None}]
