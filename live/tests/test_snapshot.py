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


def test_window_changes_cover_three_six_and_twelve_months_by_the_calendar():
    s = _series()                                                  # last session: Mon 7 Dec 2026
    ch = window_changes(s, dt.date(2026, 10, 1), dt.date(2026, 1, 1))
    last = s.iloc[-1]
    assert ch["m3"] == round((last / s[:"2026-09-07"].iloc[-1] - 1) * 100, 2)
    assert ch["m6"] == round((last / s[:"2026-06-07"].iloc[-1] - 1) * 100, 2)     # 7 Jun is a Sunday: the close of Fri 5 Jun
    assert ch["y1"] == round((last / s[:"2025-12-07"].iloc[-1] - 1) * 100, 2)


def test_a_stock_younger_than_the_window_is_measured_from_its_first_session():
    s = _series()["2026-08-03":]
    ch = window_changes(s, dt.date(2026, 10, 1), dt.date(2026, 1, 1))
    assert ch["y1"] == ch["m6"] == round((s.iloc[-1] / s.iloc[0] - 1) * 100, 2) and ch["m3"] != ch["m6"]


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
    monkeypatch.setattr(extra, "yahoo_info", lambda sym, keys, errors: {"trailingPE": 22.0})
    out = tmp_path / "latest.json"
    assert snapshot.main(["x", str(out)], now=dt.datetime(2026, 12, 9, 4, 30, tzinfo=dt.timezone.utc)) == 0
    doc = json.loads(out.read_text())
    # the re-entry lights, with their history file next to the snapshot
    lights = doc["reentry"]
    assert lights["week"] == "2026-12-04" and lights["asof"] == "2026-12-09" and [x["id"] for x in lights["signals"]] == ["broad", "credit", "rates", "turn", "cash"]
    assert lights["signals"][0]["status"] in ("green", "amber", "red") and lights["signals"][3]["status"] in ("green", "amber", "red")
    assert lights["signals"][0]["r"]["pe"] is not None
    assert lights["signals"][1]["status"] is None and "hy" in lights["pending"] and lights["final"] is False      # no FRED key here: credit has no reading
    hist = json.loads((tmp_path / "reentry_history.json").read_text())
    assert len(hist) == 27 and hist[-1]["week"] == "2026-12-04" and all(h["rebuilt"] for h in hist[:-1]) and len(lights["history"]) == 26
    # market internals and the dollar effect
    ins = doc["internals"]
    assert set(ins["breadth"]) == {"all", "energy", "chips", "infra", "apps"} and ins["breadth"]["all"]["n"] == len(baskets) and len(ins["breadth_w"]) == 52
    assert [x["id"] for x in ins["rs"]] == ["ai_xlp", "smh_xlp", "rsp_spy"] and ins["term"]["last"] > 0 and ins["move"]["last"] > 0 and ins["asof"] == "2026-12-08"
    assert doc["fx"]["eurusd"]["last"] > 0 and doc["fx"]["world"]["check"] is not None
    # the longer windows, and the sell-off as a window of its own
    assert all({"so", "m3", "m6", "y1"} <= set(c["ch"]) for c in doc["companies"]) and all("so" in a["ch"] and "weekly" in a for a in doc["assets"])
    assert doc["companies"][0]["ch"]["so"] == doc["companies"][0]["so"] and len(doc["companies"][0]["daily"]) == 70
    assert "so" in doc["gauges"]["semis_vs_spx"]["ch"]
    assert "NaN" not in out.read_text()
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


def test_main_adds_the_phase_two_blocks_and_survives_their_sources_failing(tmp_path, monkeypatch):
    import json
    import math
    from live import extra, fundamentals, snapshot
    idx = pd.bdate_range("2022-10-03", "2026-12-08")
    def series(k):
        return pd.Series([100 + 20 * math.sin(i / 40 + k) + i * 0.01 for i in range(len(idx))], index=idx)
    def frame(k):
        c = series(k)
        return pd.DataFrame({"Close": c, "Adj Close": c, "Dividends": 0.0, "Volume": 1000.0})
    monkeypatch.setattr(snapshot, "fetch_prices", lambda syms: {s: series(n % 7) for n, s in enumerate(syms)})
    monkeypatch.setattr(extra, "fetch_extra", lambda syms: {s: frame(n % 5) for n, s in enumerate(syms)})
    monkeypatch.setattr(extra, "yahoo_profile", lambda sym, errors: {"info": {}})
    def no_sec(url, ua):
        raise TimeoutError()
    monkeypatch.setattr(extra, "sec_get", no_sec)
    monkeypatch.setenv("SEC_USER_AGENT", "Example Person person@example.org")
    monkeypatch.delenv("FRED_API_KEY", raising=False)
    monkeypatch.setattr(extra, "yahoo_info", lambda sym, keys, errors: {"trailingPE": 22.0})
    monkeypatch.setattr(fundamentals, "yahoo_fields", lambda sym: {"trailingPE": 22.0, "forwardPE": 20.0, "marketCap": 1e12})
    q = pd.Series([10e9] * 4, index=pd.to_datetime(["2025-12-31", "2026-03-31", "2026-06-30", "2026-09-30"]))
    monkeypatch.setattr(fundamentals, "yahoo_cash", lambda sym: {"ocf": q, "capex": -q / 2})
    monkeypatch.setattr(fundamentals, "fetch_bundesbank", lambda k: pd.Series([3.04], index=pd.to_datetime(["2026-12-08"])))
    out = tmp_path / "latest.json"
    assert snapshot.main(["x", str(out)], now=dt.datetime(2026, 12, 9, 4, 30, tzinfo=dt.timezone.utc)) == 0
    doc = json.loads(out.read_text())
    assert doc["valuation"]["erp"]["pe_ttm"] == 22.0 and len(doc["valuation"]["stocks"]) == 6
    rows = doc["capex"]["rows"]
    assert [r["sym"] for r in rows] == ["MSFT", "GOOGL", "AMZN", "META", "ORCL"] and rows[0]["src"] == "yahoo" and rows[0]["ratio"] == 50.0
    assert doc["liquidity"] is None and doc["rates"] is None           # no FRED key in this run
    assert doc["euro"]["bund2"] == 3.04 and doc["euro"]["bund_date"] == "2026-12-08"
    assert any(e.startswith("sec facts MSFT") for e in doc["errors"]) and any(e.startswith("liquidity") for e in doc["errors"])
    assert doc["reentry"]["week"] == "2026-12-04"                      # the earlier blocks are untouched
    assert "NaN" not in out.read_text() and "person@example.org" not in out.read_text()


def test_main_adds_the_phase_three_blocks(tmp_path, monkeypatch):
    import json
    import math
    from live import evc, extra, fundamentals, snapshot
    from live.tests.test_evc import FACTS, INFO, TS
    idx = pd.bdate_range("2022-10-03", "2026-12-08")
    def series(k):
        return pd.Series([100 + 20 * math.sin(i / 40 + k) + i * 0.01 for i in range(len(idx))], index=idx)
    def frame(k):
        c = series(k)
        return pd.DataFrame({"Close": c, "Adj Close": c, "Dividends": 0.0, "Volume": 1000.0})
    monkeypatch.setattr(snapshot, "fetch_prices", lambda syms: {s: series(n % 7) for n, s in enumerate(syms)})
    monkeypatch.setattr(extra, "fetch_extra", lambda syms: {s: frame(n % 5) for n, s in enumerate(syms)})
    monkeypatch.setattr(extra, "yahoo_profile", lambda sym, errors: {"info": dict(INFO)})
    asked = []
    class Resp:
        def __init__(self, body): self.body = body
        def json(self): return self.body
    def sec(url, ua):
        asked.append(url)
        if url.endswith("companyfacts/CIK0001109116.json"):
            return Resp(FACTS)
        raise TimeoutError()
    monkeypatch.setattr(extra, "sec_get", sec)
    monkeypatch.setenv("SEC_USER_AGENT", "Example Person person@example.org")
    monkeypatch.delenv("FRED_API_KEY", raising=False)
    monkeypatch.setattr(extra, "yahoo_info", lambda sym, keys, errors: {"trailingPE": 22.0} if sym == "SPY" else
                        {"earningsTimestampStart": TS("2027-02-10T21:00:00"), "isEarningsDateEstimate": True, "earningsTimestamp": TS("2026-11-04T21:00:00")})
    monkeypatch.setattr(fundamentals, "yahoo_fields", lambda sym: {})
    monkeypatch.setattr(fundamentals, "yahoo_cash", lambda sym: {})
    monkeypatch.setattr(fundamentals, "fetch_bundesbank", lambda k: pd.Series(dtype=float))
    ref = tmp_path / "analysis.json"
    ref.write_text(json.dumps({"ref": {"val": [{"k": "erp", "v": -1.14, "median": 1.63, "date": "2026-09-30"}]}}))
    monkeypatch.setenv("REF_FILE", str(ref))
    out = tmp_path / "latest.json"
    assert snapshot.main(["x", str(out)], now=dt.datetime(2026, 12, 9, 4, 30, tzinfo=dt.timezone.utc)) == 0
    doc = json.loads(out.read_text())
    e = doc["evc"]
    assert e["debt"]["debt"] == 152.344 and e["debt"]["net"] == 64.995 and e["debt"]["repaid_q"] == 5.0
    assert [r["date"] for r in e["short_hist"]] == ["2026-10-15", "2026-11-13"]
    assert json.loads((tmp_path / "evc_short_history.json").read_text()) == e["short_hist"]
    assert [c["sym"] for c in e["cohort"]] == list(evc.COHORT) and e["cohort"][0]["next"] == "2027-02-10" and e["cohort"][0]["last"] == "2026-11-04"
    b = doc["reentry"]["signals"][0]
    assert b["r"]["erp_median"] == 1.63 and b["r"]["erp_ref_now"] == -1.14 and b["legs"]["premium"] is False
    assert sum(1 for u in asked if "companyfacts" in u) == 1
    assert not any(x.startswith("dated research") for x in doc["errors"]) and not any(x.startswith("yahoo info") for x in doc["errors"])
    assert "NaN" not in out.read_text() and "person@example.org" not in out.read_text()


def test_main_survives_a_broken_short_record_and_a_failing_sec(tmp_path, monkeypatch):
    import json
    import math
    from live import extra, fundamentals, snapshot
    from live.tests.test_evc import INFO
    idx = pd.bdate_range("2022-10-03", "2026-12-08")
    def frame(k):
        c = pd.Series([100 + 20 * math.sin(i / 40 + k) + i * 0.01 for i in range(len(idx))], index=idx)
        return pd.DataFrame({"Close": c, "Adj Close": c, "Dividends": 0.0, "Volume": 1000.0})
    monkeypatch.setattr(snapshot, "fetch_prices", lambda syms: {s: frame(n % 7)["Close"] for n, s in enumerate(syms)})
    monkeypatch.setattr(extra, "fetch_extra", lambda syms: {s: frame(n % 5) for n, s in enumerate(syms)})
    monkeypatch.setattr(extra, "yahoo_profile", lambda sym, errors: {"info": dict(INFO)})
    def no_sec(url, ua):
        raise TimeoutError()
    monkeypatch.setattr(extra, "sec_get", no_sec)
    monkeypatch.setenv("SEC_USER_AGENT", "Example Person person@example.org")
    monkeypatch.delenv("FRED_API_KEY", raising=False)
    (tmp_path / "analysis.json").write_text("")
    monkeypatch.setenv("REF_FILE", str(tmp_path / "analysis.json"))
    monkeypatch.setattr(extra, "yahoo_info", lambda sym, keys, errors: {})
    monkeypatch.setattr(fundamentals, "yahoo_fields", lambda sym: {})
    monkeypatch.setattr(fundamentals, "yahoo_cash", lambda sym: {})
    monkeypatch.setattr(fundamentals, "fetch_bundesbank", lambda k: pd.Series(dtype=float))
    (tmp_path / "evc_short_history.json").write_text("{broken")
    out = tmp_path / "latest.json"
    assert snapshot.main(["x", str(out)], now=dt.datetime(2026, 12, 9, 4, 30, tzinfo=dt.timezone.utc)) == 0
    doc = json.loads(out.read_text())
    assert doc["evc"]["debt"] is None and doc["evc"]["short_hist"] is None
    assert any(x.startswith("sec evc facts") for x in doc["errors"]) and any(x.startswith("short record") for x in doc["errors"])
    assert (tmp_path / "evc_short_history.json").read_text() == "{broken"
    assert doc["reentry"]["signals"][0]["r"]["erp_median"] is None and doc["companies"]
    assert any(x.startswith("dated research") for x in doc["errors"])
    assert sorted(x.split(":")[0] for x in doc["errors"] if x.startswith("yahoo info") and "results dates" in x) == ["yahoo info " + s for s in sorted(("APP", "META", "TTD", "U", "CRTO"))]
