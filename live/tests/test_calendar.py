import datetime as dt

from live import calendar as cal

FOMC = """<h4>2026 FOMC Meetings</h4>
<div class="fomc-meeting__month col-xs-5"><strong>December</strong></div><div class="fomc-meeting__date col-xs-4">8-9*</div>
<h4>2027 FOMC Meetings</h4>
<div class="fomc-meeting__month col-xs-5"><strong>January</strong></div><div class="fomc-meeting__date col-xs-4">26-27</div>
<div class="fomc-meeting__month col-xs-5"><strong>Apr/May</strong></div><div class="fomc-meeting__date col-xs-4">30-1</div>"""

ECB = """<dt>16/12/2026</dt><dd>Governing Council of the ECB: monetary policy meeting in Frankfurt (Day 1)</dd>
<dt>17/12/2026</dt><dd>Governing Council of the ECB: monetary policy meeting in Frankfurt (Day 2), followed by press conference</dd>
<dt>24/02/2027</dt><dd>Governing Council of the ECB: non-monetary policy meeting (virtual)</dd>"""


def test_fomc_decision_is_the_last_meeting_day():
    assert cal.parse_fomc(FOMC.replace("Apr/May", "April/May")) == [dt.date(2026, 12, 9), dt.date(2027, 1, 27), dt.date(2027, 5, 1)]


def test_ecb_decision_is_the_day_with_the_press_conference():
    assert cal.parse_ecb(ECB) == [dt.date(2026, 12, 17)]


def test_fred_keeps_market_releases_inside_the_window():
    rows = [{"release_name": "Consumer Price Index", "date": "2026-12-16"},
            {"release_name": "Consumer Price Index", "date": "2026-12-16"},
            {"release_name": "H.8 Assets and Liabilities", "date": "2026-12-16"},
            {"release_name": "Employment Situation", "date": "2027-01-08"}]
    ev = cal.fred_events(rows, dt.date(2026, 12, 14), dt.date(2026, 12, 27))
    assert [(e["d"], e["title"], e["key"]) for e in ev] == [("2026-12-16", "US inflation (CPI)", "cpi")]


def test_earnings_marks_a_range_as_estimated():
    cals = {"MU": {"Earnings Date": ["2026-12-17"]}, "ORCL": {"Earnings Date": ["2026-12-15", "2026-12-19"]},
            "NVDA": {"Earnings Date": ["2027-02-25"]}, "X": {}}
    ev = cal.earnings_events(cals, {"MU": "Micron", "ORCL": "Oracle"}, dt.date(2026, 12, 14), dt.date(2026, 12, 27))
    assert [(e["title"], e["est"]) for e in sorted(ev, key=lambda e: e["d"])] == [("Oracle results", True), ("Micron results", False)]


def test_build_survives_failed_sources():
    def getter(url, **kw):
        raise OSError("down")
    out = cal.build({"companies": [{"sym": "MU", "name": "Micron"}]}, dt.date(2026, 12, 14), "", getter=getter,
                    yahoo=lambda s: {"Earnings Date": ["2026-12-17"]} if s == "MU" else {}, yahoo_pause=0)
    assert out["sources"]["fed"].startswith("failed") and out["sources"]["fred"].startswith("skipped")
    assert [e["title"] for e in out["events"]] == ["Micron results"]
