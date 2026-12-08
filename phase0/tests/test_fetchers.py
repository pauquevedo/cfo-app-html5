from datetime import date
import pandas as pd
import pytest
from phase0.probes.fetchers import (MissingKey, fetch_gemini, fetch_json, name_matches, parse_csv_dates, parse_feed,
                                    parse_gdelt, parse_grounding, parse_json_dates, redact, summarize_history)

def test_csv_by_position_skips_missing_values():
    text = "observation_date,VIXCLS\n2026-12-07,16.1\n2026-12-08,.\n2026-12-09,15.4\n"
    assert parse_csv_dates(text, 0, 1) == [date(2026, 12, 7), date(2026, 12, 9)]

def test_csv_by_name_and_a_body_that_is_not_csv():
    text = "KEY,TIME_PERIOD,OBS_VALUE\nYC.B,2026-12-08,2.41\n"
    assert parse_csv_dates(text, "TIME_PERIOD", "OBS_VALUE") == [date(2026, 12, 8)]
    assert parse_csv_dates("<html>Get your apikey</html>", 0, 4) == []

def test_json_filter_and_taiwan_calendar_dates():
    rows = [{"公司代號": "2330", "資料年月": "11511"}, {"公司代號": "2317", "資料年月": "11511"}]
    assert parse_json_dates(rows, [], "資料年月", where={"公司代號": "2330"}, date_format="roc_yyymm") == [date(2026, 11, 1)]
    assert parse_json_dates([{"Date": "1151208"}], [], "Date", date_format="roc_yyymmdd") == [date(2026, 12, 8)]

def test_json_nested_path_and_plain_date_strings():
    concept = {"units": {"USD": [{"end": "2026-09-30", "val": 2}, {"end": "2026-06-30", "val": 1}]}}
    assert parse_json_dates(concept, ["units", "USD"], "end") == [date(2026, 6, 30), date(2026, 9, 30)]
    subs = {"filings": {"recent": {"filingDate": ["2026-12-10", "2026-11-10"]}}}
    assert parse_json_dates(subs, ["filings", "recent", "filingDate"], None) == [date(2026, 11, 10), date(2026, 12, 10)]
    assert parse_json_dates({"units": {}}, ["units", "USD"], "end") == []

def test_feed_rss_and_atom():
    rss = "<rss><channel><item><title>A</title><pubDate>Wed, 09 Dec 2026 05:00:00 GMT</pubDate></item></channel></rss>"
    assert parse_feed(rss) == ([date(2026, 12, 9)], "A")
    atom = '<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>B</title><updated>2026-12-08T10:00:00Z</updated></entry></feed>'
    assert parse_feed(atom) == ([date(2026, 12, 8)], "B")
    assert parse_feed("<html>blocked</html>") == ([], None)

def test_gdelt_and_grounding():
    assert parse_gdelt({"articles": [{"seendate": "20261209T053000Z"}]}) == [date(2026, 12, 9)]
    assert parse_gdelt({}) == []
    grounded = {"modelVersion": "gemini-4-carbon", "candidates": [{"groundingMetadata": {
        "webSearchQueries": ["q"], "groundingChunks": [{"web": {}}, {"web": {}}]}}]}
    assert parse_grounding(grounded) == {"grounded": True, "queries": 1, "sources": 2, "model": "gemini-4-carbon"}
    assert parse_grounding({"candidates": [{}]})["grounded"] is False

def test_history_summary_and_name_check():
    df = pd.DataFrame({"Close": [10.0, None, 12.0], "Volume": [100, 100, 200]},
                      index=pd.to_datetime(["2026-12-07", "2026-12-08", "2026-12-09"]))
    assert summarize_history(df) == ([date(2026, 12, 7), date(2026, 12, 9)], 1700.0)
    assert name_matches("SK Hynix", "SK hynix Inc.")
    assert name_matches("BE Semiconductor", "BE Semiconductor Industries N.V.")
    assert not name_matches("Disco", "Tokyo Electron Limited")
    assert not name_matches("Disco", None)

def test_json_skips_missing_values_and_redact_hides_keys():
    obs = {"observations": [{"date": "2026-12-08", "value": "."}, {"date": "2026-12-09", "value": "15.4"}]}
    assert parse_json_dates(obs, ["observations"], "date", value_field="value") == [date(2026, 12, 9)]
    assert redact("400 for url: https://x/y?api_key=abcd1234efgh", ["abcd1234efgh", ""]) == "400 for url: https://x/y?api_key=***"
    assert redact("short ab stays", ["ab"]) == "short ab stays"

def test_a_missing_key_raises(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("FRED_API_KEY", raising=False)
    with pytest.raises(MissingKey):
        fetch_gemini("gemini-4-carbon", "hello")
    with pytest.raises(MissingKey):
        fetch_json("https://api.stlouisfed.org/fred/series/observations?series_id=VIXCLS&file_type=json",
                   ["observations"], "date", value_field="value", key_env="FRED_API_KEY")


def test_sec_hosts_use_the_declared_user_agent(monkeypatch):
    from phase0.probes.fetchers import USER_AGENT, headers_for
    monkeypatch.setenv("SEC_USER_AGENT", "Example Person person@example.org")
    assert headers_for("https://data.sec.gov/submissions/CIK0001046179.json")["User-Agent"] == "Example Person person@example.org"
    assert headers_for("https://www.sec.gov/cgi-bin/browse-edgar")["User-Agent"] == "Example Person person@example.org"
    assert headers_for("https://fred.stlouisfed.org/graph/fredgraph.csv")["User-Agent"] == USER_AGENT
    monkeypatch.delenv("SEC_USER_AGENT")
    assert headers_for("https://data.sec.gov/x")["User-Agent"] == USER_AGENT
