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


def test_macro_block_keeps_history_from_nov_2022_and_a_daily_tail_for_daily_series():
    from live.snapshot import macro_block
    daily = pd.Series(range(1100), index=pd.bdate_range(end="2026-12-07", periods=1100), dtype=float)
    monthly = pd.Series(range(60), index=pd.date_range(end="2026-11-01", periods=60, freq="MS"), dtype=float)
    out = macro_block({"y10": daily, "cpi": monthly})
    assert out["y10"]["monthly"][0][0] == "2022-11"
    assert len(out["y10"]["d"]) == 90 and out["y10"]["d"][-1] == ["2026-12-07", 1099.0]
    assert "d" not in out["cpi"] and out["cpi"]["monthly"][0][0] == "2022-11"


def test_main_adds_the_basket_peak_the_extra_assets_and_the_company_block(tmp_path, monkeypatch):
    import json
    import math
    import yaml
    from live import extra, snapshot
    idx = pd.bdate_range("2022-10-03", "2026-12-08")
    def series(k):
        return pd.Series([100 + 20 * math.sin(i / 40 + k) + i * 0.01 for i in range(len(idx))], index=idx)
    def frame(k):
        c = series(k)
        return pd.DataFrame({"Close": c, "Adj Close": c, "Dividends": 0.0, "Volume": 1000.0})
    baskets = yaml.safe_load(open(snapshot.ROOT / "phase0/baskets.yaml"))
    monkeypatch.setattr(snapshot, "fetch_prices", lambda syms: {s: series(n % 7) for n, s in enumerate(syms)})
    monkeypatch.setattr(extra, "fetch_extra", lambda syms: {s: frame(n % 5) for n, s in enumerate(syms) if s != "TLT"})
    monkeypatch.setattr(extra, "yahoo_profile", lambda sym, errors: {"info": {"marketCap": 9.0e8, "impliedSharesOutstanding": 90_000_000}})
    def no_sec(url, ua):
        raise TimeoutError()
    monkeypatch.setattr(extra, "sec_get", no_sec)
    monkeypatch.setenv("SEC_USER_AGENT", "Example Person person@example.org")
    monkeypatch.delenv("FRED_API_KEY", raising=False)
    out = tmp_path / "latest.json"
    assert snapshot.main(["x", str(out)]) == 0
    doc = json.loads(out.read_text())
    assert len(doc["companies"]) == len(baskets) and "pk" in doc["companies"][0]
    assert doc["ai"]["peak"] <= "2026-12-08" and len(doc["ai"]["worst"]) == 10 and doc["ai"]["since_peak"] is not None
    assert doc["ai"]["worst_avg"] == round(sum(w[1] for w in doc["ai"]["worst"]) / 10, 2) and doc["ai"]["worst_avg"] < 0
    falls = sorted(w[1] for w in doc["ai"]["worst"])
    assert doc["ai"]["worst_med"] == round((falls[4] + falls[5]) / 2, 2)
    assert len(doc["evc"]["worst_weeks"]) == 10 and doc["evc"]["worst_weeks"][0][:2] == doc["ai"]["worst"][0]
    assert doc["ai"]["peak"] <= doc["ai"]["start"] <= "2026-12-08" and doc["ai"]["since_start"] is not None and "gap" in doc["ai"] and "dip" in doc["ai"]
    assert doc["ai"]["since_start"] == round(sum(c["so"] for c in doc["companies"]) / len(doc["companies"]), 2)
    assert all("so" in a and "hi_date" in a for a in doc["assets"])
    ids = {a["id"] for a in doc["assets"]}
    assert {"EVC", "XEON", "VHYL", "KBE"} <= ids and "TLT" not in ids
    assert "no prices: TLT" in doc["errors"] and "sec submissions: TimeoutError" in doc["errors"]
    assert doc["evc"]["hi52"] and doc["evc"]["profile"]["info"]["marketCap"] == 9.0e8
    evc_last = next(a for a in doc["assets"] if a["id"] == "EVC")["last"]
    assert doc["evc"]["mcap"] == {"shares": 90_000_000, "value": round(90_000_000 * evc_last)}
    assert "adjusted" in doc["rule"]
    assert "person@example.org" not in out.read_text()


def test_level_dates_flags_a_twelve_month_rate_that_lags_its_own_index():
    import pandas as pd
    from live import snapshot
    macro = {"cpi": {"last": 3.7, "date": "2026-09-01"}, "hicp": {"last": 4.0, "date": "2026-10-01"}}
    def fetch(sid, units):
        assert (sid, units) == ("CPIAUCSL", "lin")
        return pd.Series([330.0, 331.3], index=pd.to_datetime(["2026-09-01", "2026-10-01"]))
    snapshot.level_dates(macro, fetch)
    assert macro["cpi"]["level_date"] == "2026-10-01" and "level_date" not in macro["hicp"]


def test_level_dates_adds_nothing_when_the_rate_is_current_or_the_source_fails():
    import pandas as pd
    from live import snapshot
    macro = {"cpi": {"last": 3.7, "date": "2026-10-01"}}
    snapshot.level_dates(macro, lambda sid, units: pd.Series([331.3], index=pd.to_datetime(["2026-10-01"])))
    assert "level_date" not in macro["cpi"]
    def broken(sid, units):
        raise TimeoutError()
    snapshot.level_dates(macro, broken)
    assert "level_date" not in macro["cpi"]
