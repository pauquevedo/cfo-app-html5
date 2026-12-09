import json
from pathlib import Path

from live.reading import checked, facts, parse, run

D = json.loads(Path("live/out/latest.json").read_text())
F = facts(D)


def test_facts_are_public_market_figures_only():
    s = json.dumps(F).lower()
    for word in ("allocation", "tranche", "smadex", "entravision", "evc", "cash_eur"):
        assert word not in s
    assert set(F["layer_change_pct"]) == {"energy", "chips", "infra", "apps"}


def test_a_text_with_a_number_not_in_the_facts_is_dropped():
    vix = F["vix"]["last"]
    good = {"vix": f"The VIX at {vix} says fear is elevated but not extreme."}
    bad = {"vix": "The VIX at 87.3 says panic."}
    assert checked(good, F)[0] == {"vix": good["vix"]}
    assert checked(bad, F)[0] == {} and any(x.startswith("vix") for x in checked(bad, F)[1])


def test_advice_is_dropped():
    out, dropped = checked({"lead": "Investors should buy chips now."}, F)
    assert out == {} and any(x.startswith("lead") for x in dropped)


def test_parse_reads_fenced_json_and_rejects_garbage():
    assert parse('```json\n{"lead": "x"}\n```') == {"lead": "x"}
    assert parse("no json here") is None


def test_run_never_raises_and_records_missing_keys_and_errors():
    def boom(prompt, key): raise RuntimeError("down")
    def fine(prompt, key): return json.dumps({"lead": "Chips led the fall while credit stayed calm."}), {"in": 10, "out": 5}
    doc = run(D, {"a": ("m1", fine, "k"), "b": ("m2", boom, "k"), "c": ("m3", fine, None)})
    assert doc["models"]["a"]["ok"] and doc["models"]["a"]["texts"]["lead"].startswith("Chips")
    assert doc["models"]["b"] == {"model": "m2", "ok": False, "err": "RuntimeError"}
    assert doc["models"]["c"]["err"] == "no key"


def test_labels_and_years_are_not_mistaken_for_figures():
    t = "Chips trail the S&P 500 and few stocks hold their 50-day or 200-day averages in 2026."
    assert checked({"semis": t}, F)[0] == {"semis": t}


def test_yesterday_becomes_the_last_session():
    out, _ = checked({"layers": "Apps rose yesterday while chips fell."}, F)
    assert out["layers"] == "Apps rose in the last session while chips fell."


def test_adtech_facts_and_reading_are_checked_like_the_markets_reading():
    from live.reading import adtech_facts, run_adtech
    news = {"adtech": {"items": [{"title": "AppLovin beats estimates", "source": "AdExchanger", "date": "2026-12-08T10:00Z", "co": "AppLovin", "topic": "Results"}]}}
    af = adtech_facts(D, news)
    assert "AppLovin" in af["change_pct_by_company"] and af["headlines"][0]["title"] == "AppLovin beats estimates"
    assert "Entravision" in af["change_pct_by_company"]
    app = af["change_pct_by_company"]["AppLovin"]["y1"]
    def fine(prompt, key): return json.dumps({"lead": f"AppLovin is up {app}% in a year.", "watch": "Watch the 99.9% jump."}), {}
    doc = run_adtech(D, news, {"claude": ("m", fine, "k")})
    m = doc["models"]["claude"]
    assert "lead" in m["texts"] and "watch" not in m["texts"]


def test_numbers_with_thousands_commas_in_headlines_are_allowed():
    f = {"headlines": [{"title": "Rep. sells up to $15,000 of TBLA"}]}
    assert checked({"lead": "A lawmaker sold up to $15,000 of Taboola."}, f, ("lead",))[0]
