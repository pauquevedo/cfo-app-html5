import json
import time
from datetime import date
from phase0.probes.catalog import Basket, Entry
from phase0.probes.fetchers import Fetched, MissingKey
from phase0.probes.run import main, run_all, write_results

RUN = date(2026, 12, 10)

def entry(id, kind, **params):
    return Entry(id=id, metric="m", source="s", kind=kind, params=params, frequency="daily", min_years=0)

def fine(**_):
    return Fetched(dates=[date(2026, 12, 9)], meta={})

def test_one_failure_does_not_stop_the_run(tmp_path):
    def boom(**_):
        raise RuntimeError("429 Too Many Requests")
    doc = run_all([entry("a", "bad"), entry("b", "good")], [], run_date=RUN, fetchers={"bad": boom, "good": fine})
    by = {r["id"]: r for r in doc["results"]}
    assert by["a"]["status"] == "error" and "429" in by["a"]["error"]
    assert by["b"]["status"] == "ok"
    assert write_results(doc, tmp_path).name == "2026-12-10.json"

def test_timeout_missing_key_and_budget():
    def slow(**_):
        time.sleep(0.5)
        return fine()
    def nokey(**_):
        raise MissingKey("GEMINI_API_KEY not set")
    doc = run_all([entry("a", "slow"), entry("b", "nokey")], [], run_date=RUN,
                  fetchers={"slow": slow, "nokey": nokey}, timeout_s=0.05)
    by = {r["id"]: r for r in doc["results"]}
    assert (by["a"]["status"], by["a"]["error"]) == ("error", "timeout")
    assert by["b"]["status"] == "skipped"
    late = run_all([entry("a", "good"), entry("b", "good")], [], run_date=RUN, fetchers={"good": fine}, budget_s=0)
    assert [r["error"] for r in late["results"]] == ["budget exceeded", "budget exceeded"]

def test_symbols_are_fetched_once_and_names_are_checked():
    calls = []
    def yahoo(symbol):
        calls.append(symbol)
        return Fetched(dates=[date(2026, 12, 9)], meta={"name": "Taiwan Semiconductor Manufacturing", "currency": "USD"})
    baskets = [Basket("TSMC", "chips", "foundry", "asia_ex_china", "2330.TW", "TSM")]
    doc = run_all([entry("yahoo_tsm", "yahoo", symbol="TSM")], baskets, run_date=RUN, fetchers={"yahoo": yahoo})
    assert sorted(calls) == ["2330.TW", "TSM"]
    by = {r["id"]: r for r in doc["results"]}
    assert {"yahoo_tsm", "basket:2330.TW", "basket:TSM"} <= set(by)
    assert by["basket:TSM"]["meta"]["name_ok"] is False     # flagged for a look by hand in Task 9

def test_page_checks_and_metadata_only():
    def page(**_):
        return Fetched(dates=[], meta={"passed": False, "detail": "marker missing", "http_status": 200})
    doc = run_all([entry("p", "page"), entry("b", "good")], [], run_date=RUN, fetchers={"page": page, "good": fine})
    by = {r["id"]: r for r in doc["results"]}
    assert (by["p"]["status"], by["p"]["error"]) == ("error", "marker missing")
    assert set(by["b"]) == {"id", "source", "identifier", "status", "first", "last", "n_obs", "years",
                            "d1", "seconds", "error", "meta"}
    assert by["b"]["last"] == "2026-12-09" and doc["run_date"] == "2026-12-10" and doc["schema"] == "phase0-1"

def test_keys_never_reach_the_results_file(tmp_path, monkeypatch):
    monkeypatch.setenv("FRED_API_KEY", "abcd1234efgh")
    def leaky(**_):
        raise RuntimeError("400 Client Error for url: https://api.stlouisfed.org/x?api_key=abcd1234efgh")
    doc = run_all([entry("a", "leaky")], [], run_date=RUN, fetchers={"leaky": leaky})
    text = write_results(doc, tmp_path).read_text()
    assert "abcd1234efgh" not in text and "api_key=***" in text

def test_a_fatal_error_still_writes_a_file(tmp_path):
    assert main(["--out", str(tmp_path), "--catalog", str(tmp_path / "missing.yaml")]) == 0
    doc = json.loads(next(tmp_path.glob("*.json")).read_text())
    assert "missing.yaml" in doc["fatal"] and doc["results"] == []
