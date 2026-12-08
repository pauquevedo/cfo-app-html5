import datetime as dt

import pandas as pd

from live.snapshot import cut_today, vs_ma200, window_changes


def _series():
    idx = pd.bdate_range("2022-11-28", "2026-12-07")
    return pd.Series(range(100, 100 + len(idx)), index=idx, dtype=float)


def test_window_changes_use_the_right_base_sessions():
    s = _series()
    ch = window_changes(s, dt.date(2026, 10, 1), dt.date(2026, 1, 1))
    last = s.iloc[-1]
    assert ch["y"] == round((last / s.iloc[-2] - 1) * 100, 2)
    assert ch["w"] == round((last / s.iloc[-6] - 1) * 100, 2)
    assert ch["m"] == round((last / s.iloc[-22] - 1) * 100, 2)
    assert ch["q"] == round((last / s[:"2026-09-30"].iloc[-1] - 1) * 100, 2)
    assert ch["ytd"] == round((last / s[:"2025-12-31"].iloc[-1] - 1) * 100, 2)
    assert ch["all22"] == round((last / s[:"2022-11-30"].iloc[-1] - 1) * 100, 2)
    assert ch["all25"] == round((last / s[:"2024-12-31"].iloc[-1] - 1) * 100, 2)


def test_short_history_falls_back_to_first_session_for_cycle_start():
    s = _series()["2024-03-01":]
    ch = window_changes(s, dt.date(2026, 10, 1), dt.date(2026, 1, 1))
    assert ch["all22"] == round((s.iloc[-1] / s.iloc[0] - 1) * 100, 2)


def test_ma200_needs_200_sessions():
    assert vs_ma200(_series().iloc[:150]) is None
    assert vs_ma200(_series()) is not None


def test_cut_today_drops_the_run_day():
    df = pd.DataFrame({"c": [1, 2]}, index=pd.to_datetime(["2026-12-07", "2026-12-08"]))
    assert list(cut_today(df, dt.date(2026, 12, 8))["c"]) == [1]
