from phase0.probes.report import missing_mornings, render_markdown, summarize

def res(id, status, d1=None):
    return {"id": id, "source": "s", "identifier": "i", "status": status, "first": "2010-01-04",
            "last": "2026-12-09", "n_obs": 2, "years": 16.9, "d1": d1, "seconds": 1.0,
            "error": None if status == "ok" else "boom", "meta": {}}

def run(day, results, start="06:41"):
    return {"schema": "phase0-1", "run_date": day, "started_at": f"{day}T{start}:00Z",
            "finished_at": f"{day}T06:45:00Z", "seconds": 240.0, "runner": "1", "results": results}

RUNS = [run("2026-12-10", [res("a", "ok", True), res("b", "ok")]),
        run("2026-12-11", [res("a", "error")]),
        run("2026-12-14", [res("a", "ok", True), res("b", "stale")])]

def test_days_ok_over_days_run():
    rows = {r["id"]: r for r in summarize(RUNS)}
    assert (rows["a"]["days_ok"], rows["a"]["days_run"], rows["a"]["d1_days"]) == (2, 3, 2)
    assert (rows["b"]["days_ok"], rows["b"]["days_run"]) == (1, 2)
    assert rows["a"]["statuses"] == ["ok", "error", "ok"] and rows["a"]["last_error"] == "boom"

def test_a_skipped_saturday_is_listed_and_sunday_is_not():
    assert missing_mornings(RUNS) == ["2026-12-12"]

def test_run_log_shows_the_start_delay():
    md = render_markdown(summarize(RUNS), RUNS)
    assert "| 2026-12-10 | 06:41 | 11 | 4 |" in md
    assert "2026-12-12" in md
