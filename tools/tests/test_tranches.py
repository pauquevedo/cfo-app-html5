"""config/allocation.json: Pau's own percentages, read only on request, never published. Fixed data, no network."""
import json
import pathlib

import pytest

from tools import tranches as T

LIGHTS = {"reentry": {"week_ending": "2026-12-04", "final": True, "signals": [
    {"id": "broad", "status": "amber"}, {"id": "credit", "status": "amber"}, {"id": "rates", "status": "green"},
    {"id": "turn", "status": "red"}, {"id": "cash", "status": "green"}]}}
GOOD = {"tranches": 4, "split": {"defensive": 30, "core": 40, "bonds": 20, "tactical": 10}}


def test_a_valid_file_passes():
    assert T.validate(GOOD) == GOOD


@pytest.mark.parametrize("bad, why", [
    ({"tranches": 4, "split": {"defensive": 30, "core": 40, "bonds": 20, "tactical": 20}}, "add up to 100"),
    ({"tranches": 0, "split": GOOD["split"]}, "tranches"),
    ({"tranches": 2.5, "split": GOOD["split"]}, "tranches"),
    ({"tranches": 4, "split": {"defensive": 30, "core": 40, "bonds": 30}}, "four"),
    ({"tranches": 4, "split": {"defensive": -10, "core": 60, "bonds": 40, "tactical": 10}}, "between 0 and 100"),
    ({"tranches": 4, "split": GOOD["split"], "cash_eur": 250000}, "only"),
    ({"tranches": 4, "split": dict(GOOD["split"], defensive="30")}, "number"),
    ([], "object"),
])
def test_anything_but_percentages_is_refused(bad, why):
    with pytest.raises(ValueError, match=why):
        T.validate(bad)


def test_each_green_light_unlocks_one_tranche_of_its_sleeve():
    rows, total = T.apply(GOOD, LIGHTS)
    by = {r["light"]: r for r in rows}
    assert by["rates"] == {"light": "rates", "status": "green", "sleeve": "bonds", "tranche": 5.0, "unlocked": True}
    assert by["cash"]["sleeve"] == "defensive" and by["cash"]["tranche"] == 7.5 and by["cash"]["unlocked"] is True
    assert by["broad"]["sleeve"] == "core" and by["broad"]["unlocked"] is False and by["turn"]["sleeve"] == "tactical"
    assert total == 12.5


def test_without_a_reading_nothing_is_unlocked():
    rows, total = T.apply(GOOD, {"reentry": {"signals": [{"id": "cash", "status": None}]}})
    assert total == 0 and rows[0]["unlocked"] is False


def test_without_the_file_the_tool_says_so_and_prints_no_figures(tmp_path, capsys):
    data = tmp_path / "latest.json"; data.write_text(json.dumps(LIGHTS))
    assert T.main(["x", str(tmp_path / "allocation.json"), str(data)]) == 0
    out = capsys.readouterr().out
    assert "No allocation file" in out and "%" not in out


def test_with_the_file_the_tool_prints_the_mapping_and_the_disclaimer(tmp_path, capsys):
    cfg = tmp_path / "allocation.json"; cfg.write_text(json.dumps(GOOD))
    data = tmp_path / "latest.json"; data.write_text(json.dumps(LIGHTS))
    assert T.main(["x", str(cfg), str(data)]) == 0
    out = capsys.readouterr().out
    assert "week to 2026-12-04" in out and "12.5%" in out and "Not investment advice" in out


def test_nothing_that_is_published_reads_the_allocation_file():
    root = pathlib.Path(__file__).resolve().parents[2]
    hits = [str(p) for p in list((root / "page/src").glob("*")) + [root / "page/build.py"] + list((root / "export").glob("*.py"))
            if "allocation" in p.read_text(errors="ignore") or "config/" in p.read_text(errors="ignore")]
    assert hits == []


def test_the_allocation_file_is_never_committed():
    root = pathlib.Path(__file__).resolve().parents[2]
    assert "config/allocation.json" in (root / ".gitignore").read_text().split()
