"""Aggregate the probe results files into a Markdown report (phase 0, throwaway).

python -m phase0.probes.report --results phase0/results --out docs/phase0/probe-report.md
"""
from __future__ import annotations

import argparse
import json
from datetime import date, datetime, timedelta
from pathlib import Path
from statistics import median

OK = ("ok", "short")


def load_results(results_dir: Path) -> list[dict]:
    runs = [json.loads(p.read_text(encoding="utf-8")) for p in sorted(Path(results_dir).glob("*.json"))]
    return sorted(runs, key=lambda r: r["run_date"])


def summarize(runs: list[dict]) -> list[dict]:
    rows: dict[str, dict] = {}
    for run in runs:
        for r in run.get("results", []):
            row = rows.setdefault(r["id"], {"id": r["id"], "source": r["source"], "identifier": r["identifier"],
                                            "days_ok": 0, "days_run": 0, "statuses": [], "first": None, "years": 0.0,
                                            "d1_days": 0, "_secs": [], "last_error": None, "meta": {}})
            row["days_run"] += 1
            row["days_ok"] += r["status"] in OK
            row["statuses"].append(r["status"])
            row["d1_days"] += bool(r.get("d1"))
            row["_secs"].append(r.get("seconds") or 0.0)
            row["meta"] = r.get("meta") or {}
            if r.get("error"):
                row["last_error"] = r["error"]
            if r.get("first") and (row["first"] is None or r["first"] < row["first"]):
                row["first"] = r["first"]
            row["years"] = max(row["years"], r.get("years") or 0.0)
    out = []
    for row in rows.values():
        row["median_seconds"] = round(median(row.pop("_secs")), 2)
        out.append(row)
    return out


def missing_mornings(runs: list[dict]) -> list[str]:
    have = {r["run_date"] for r in runs}
    if not have:
        return []
    d, end, out = date.fromisoformat(min(have)), date.fromisoformat(max(have)), []
    while d <= end:
        if d.weekday() <= 5 and d.isoformat() not in have:
            out.append(d.isoformat())
        d += timedelta(days=1)
    return out


def _start(run: dict) -> datetime:
    return datetime.fromisoformat(run["started_at"].replace("Z", "+00:00"))


def _table(header: list[str], rows: list[list]) -> list[str]:
    lines = ["| " + " | ".join(header) + " |", "|" + "---|" * len(header)]
    lines += ["| " + " | ".join("" if c is None else str(c).replace("|", "/") for c in row) + " |" for row in rows]
    return lines


def render_markdown(rows: list[dict], runs: list[dict]) -> str:
    md = ["# Phase 0 probe report", "", f"Runs: {len(runs)}. Generated from `phase0/results`. Metadata only: no series values.", "",
          "## Run log", ""]
    log = []
    for run in runs:
        s = _start(run)
        log.append([run["run_date"], f"{s:%H:%M}", s.hour * 60 + s.minute - 390, round((run.get("seconds") or 0) / 60)])
    md += _table(["date", "start, UTC", "minutes after 06:30", "run minutes"], log)
    missed = missing_mornings(runs)
    fatal = [f"{r['run_date']}: {r['fatal']}" for r in runs if r.get("fatal")]
    md += ["", "## Mornings without a run", "", ", ".join(missed) if missed else "None.", "",
           "## Runs stopped by a fatal error", "", "; ".join(fatal) if fatal else "None.", ""]
    series = [r for r in rows if not r["id"].startswith("basket:") and r["source"] not in ("gemini_api",)
              and r["meta"].get("passed") is None and "items" not in r["meta"]]
    md += ["## Series", ""] + _table(
        ["id", "source", "days ok", "statuses", "first", "years", "D-1 days", "median s", "last error"],
        [[r["id"], r["source"], f"{r['days_ok']}/{r['days_run']}", " ".join(r["statuses"]), r["first"],
          round(r["years"], 1), r["d1_days"], r["median_seconds"], (r["last_error"] or "")[:90]] for r in sorted(series, key=lambda x: x["id"])])
    baskets = [r for r in rows if r["id"].startswith("basket:")]
    md += ["", "## Basket listings", ""] + _table(
        ["symbol", "name", "name check", "currency", "first", "days ok", "avg traded value, 60 d"],
        [[r["identifier"], r["meta"].get("name"), {True: "ok", False: "check by hand"}.get(r["meta"].get("name_ok"), ""),
          r["meta"].get("currency"), r["first"], f"{r['days_ok']}/{r['days_run']}",
          f"{r['meta']['avg_value_60d']:,.0f}" if r["meta"].get("avg_value_60d") else ""] for r in sorted(baskets, key=lambda x: x["id"])])
    other = [r for r in rows if r not in series and r not in baskets and r["source"] != "gemini_api"]
    md += ["", "## Feeds and pages", ""] + _table(
        ["id", "source", "days ok", "statuses", "items", "http", "last error"],
        [[r["id"], r["source"], f"{r['days_ok']}/{r['days_run']}", " ".join(r["statuses"]), r["meta"].get("items"),
          r["meta"].get("http_status"), (r["last_error"] or "")[:90]] for r in sorted(other, key=lambda x: x["id"])])
    gem = [r for r in rows if r["source"] == "gemini_api"]
    md += ["", "## Gemini grounding", ""] + _table(
        ["id", "grounded runs", "statuses", "last error"],
        [[r["id"], f"{r['days_ok']}/{r['days_run']}", " ".join(r["statuses"]), (r["last_error"] or "")[:90]] for r in gem])
    return "\n".join(md) + "\n"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--results", default="phase0/results")
    ap.add_argument("--out", default="docs/phase0/probe-report.md")
    args = ap.parse_args(argv)
    runs = load_results(Path(args.results))
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(render_markdown(summarize(runs), runs), encoding="utf-8")
    print(f"{out}: {len(runs)} runs")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
