from datetime import date
from phase0.probes.model import (business_days_after, check_result, error_result, evaluate,
                                 previous_business_day, skipped_result)

RUN = date(2026, 12, 10)  # a Thursday

def ev(dates, frequency="daily", min_years=10):
    return evaluate(dates, id="x", source="s", identifier="i", frequency=frequency,
                    min_years=min_years, run_date=RUN, seconds=0.1)

def test_previous_business_day_skips_the_weekend():
    assert previous_business_day(RUN) == date(2026, 12, 9)
    assert previous_business_day(date(2026, 12, 14)) == date(2026, 12, 11)

def test_business_days_after_counts_weekdays_only():
    assert business_days_after(date(2026, 12, 4), RUN) == 4
    assert business_days_after(date(2026, 12, 9), RUN) == 1

def test_fresh_long_daily_series_is_ok_with_d1():
    r = ev([date(2010, 1, 4), date(2026, 12, 9)])
    assert (r.status, r.d1, r.n_obs, r.meta["ahead"]) == ("ok", True, 2, False)
    assert r.years > 16.9
    assert ev([date(2010, 1, 4), date(2026, 12, 10)]).meta["ahead"] is True

def test_daily_series_goes_stale_after_three_business_days():
    assert ev([date(2010, 1, 4), date(2026, 12, 4)]).status == "stale"
    monday = ev([date(2010, 1, 4), date(2026, 12, 7)])
    assert (monday.status, monday.d1) == ("ok", False)

def test_weekly_series_goes_stale_after_ten_business_days():
    assert ev([date(2000, 1, 7), date(2026, 11, 27)], frequency="weekly").status == "ok"
    assert ev([date(2000, 1, 7), date(2026, 11, 20)], frequency="weekly").status == "stale"
    assert ev([date(2000, 1, 7), date(2026, 11, 27)], frequency="weekly").d1 is None

def test_calendar_thresholds():
    assert ev([date(2000, 1, 31), date(2026, 9, 30)], frequency="monthly").status == "ok"     # 71 days
    assert ev([date(2000, 1, 31), date(2026, 9, 25)], frequency="monthly").status == "stale"  # 76 days
    assert ev([date(2026, 12, 3)], frequency="news", min_years=0).status == "ok"              # 7 days
    assert ev([date(2026, 12, 2)], frequency="news", min_years=0).status == "stale"           # 8 days
    assert ev([date(2020, 1, 1)], frequency="none", min_years=0).status == "ok"

def test_short_history_and_precedence():
    assert ev([date(2023, 12, 11), date(2026, 12, 9)]).status == "short"
    assert ev([date(2023, 12, 11), date(2026, 12, 9)], min_years=0).status == "ok"
    assert ev([date(2023, 12, 11), date(2026, 12, 4)]).status == "stale"
    assert ev([]).status == "empty"

def test_error_skipped_and_check_results():
    assert error_result("x", "s", "i", "boom " * 100, 1.0).error == ("boom " * 100)[:300]
    assert skipped_result("x", "s", "i", "GEMINI_API_KEY not set").status == "skipped"
    assert check_result("x", "s", "i", passed=False, detail="marker missing", seconds=0.2, meta={}).status == "error"
    assert check_result("x", "s", "i", passed=True, detail=None, seconds=0.2, meta={}).status == "ok"
