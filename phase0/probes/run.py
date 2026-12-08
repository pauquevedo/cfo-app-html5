"""Run every probe once and write one results file (phase 0, throwaway).

python -m phase0.probes.run [--out phase0/results] [--only PREFIX]
                            [--catalog phase0/catalog.yaml] [--baskets phase0/baskets.yaml]
"""
from __future__ import annotations

import argparse
import json
import os
import re
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeout
from dataclasses import asdict
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Iterable

from .catalog import Basket, Entry, load_baskets, load_catalog
from .fetchers import FETCHERS, MissingKey, name_matches, redact
from .model import ProbeResult, check_result, error_result, evaluate, skipped_result

SPEC = Path("docs/superpowers/specs/2026-12-08-cfo-app-design.md")
SECRET_ENVS = ("FRED_API_KEY", "GEMINI_API_KEY", "SEC_USER_AGENT")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _row(r: ProbeResult) -> dict:
    d = asdict(r)
    for k in ("first", "last"):
        d[k] = d[k].isoformat() if d[k] else None
    return d


def _spec_section_10() -> str:
    try:
        text = SPEC.read_text(encoding="utf-8")
        m = re.search(r"^## 10\..*?(?=^## 11\.)", text, re.S | re.M)
        return m.group(0) if m else ""
    except OSError:
        return ""


def _identifier(params: dict, fallback: str) -> str:
    return str(params.get("symbol") or params.get("url") or params.get("model") or params.get("query") or fallback)


def run_all(catalog: list[Entry], baskets: list[Basket], *, run_date: date, fetchers: dict = FETCHERS,
            timeout_s: float = 30, budget_s: float = 1200) -> dict:
    t0, started = time.monotonic(), _now()
    cache: dict[tuple, tuple] = {}
    pool = ThreadPoolExecutor(max_workers=4)

    def fetch(kind: str, params: dict) -> tuple:
        key = (kind, json.dumps(params, sort_keys=True, default=str, ensure_ascii=False))
        if key in cache:
            return cache[key]
        if time.monotonic() - t0 >= budget_s:
            out = ("error", "budget exceeded", 0.0)
        elif kind not in fetchers:
            out = ("error", f"unknown kind {kind}", 0.0)
        else:
            s = time.monotonic()
            future = pool.submit(fetchers[kind], **params)
            try:
                out = ("ok", future.result(timeout=120 if kind == "gemini" else timeout_s), time.monotonic() - s)
            except FutureTimeout:
                out = ("error", "timeout", time.monotonic() - s)
            except MissingKey as exc:
                out = ("skipped", str(exc), 0.0)
            except Exception as exc:  # each probe fails alone
                out = ("error", f"{type(exc).__name__}: {exc}", time.monotonic() - s)
        cache[key] = out
        return out

    def build(id, source, identifier, kind, params, frequency, min_years, extra=None) -> ProbeResult:
        state, value, secs = fetch(kind, params)
        if state == "skipped":
            return skipped_result(id, source, identifier, value)
        if state == "error":
            return error_result(id, source, identifier, value, secs)
        meta = dict(value.meta)
        if extra:
            meta.update(extra(meta))
        if kind in ("page", "gemini"):
            return check_result(id, source, identifier, passed=bool(meta.get("passed")), detail=meta.get("detail"),
                                seconds=secs, meta=meta)
        return evaluate(value.dates, id=id, source=source, identifier=identifier, frequency=frequency,
                        min_years=min_years, run_date=run_date, seconds=secs, meta=meta)

    results = []
    spec10 = None
    for e in catalog:
        params = dict(e.params)
        if e.kind == "gemini" and "prompt" in params:
            if spec10 is None:
                spec10 = _spec_section_10()
            params["prompt"] = params["prompt"].replace("{run_date}", run_date.isoformat()).replace("{spec_section_10}", spec10)
        results.append(build(e.id, e.source, _identifier(e.params, e.id), e.kind, params, e.frequency, e.min_years))
    for b in baskets:
        for sym in dict.fromkeys(s for s in (b.local, b.us) if s):
            results.append(build(f"basket:{sym}", "yahoo", sym, "yahoo", {"symbol": sym}, "daily", 0,
                                 lambda m, b=b: {"name_ok": name_matches(b.name, m.get("name"))}))
    pool.shutdown(wait=False, cancel_futures=True)
    return {"schema": "phase0-1", "run_date": run_date.isoformat(), "started_at": started, "finished_at": _now(),
            "seconds": round(time.monotonic() - t0, 2), "runner": os.environ.get("GITHUB_RUN_ID", "local"),
            "fatal": None, "results": [_row(r) for r in results]}


def write_results(doc: dict, out_dir: Path, secrets: Iterable[str] | None = None) -> Path:
    if secrets is None:
        secrets = [os.environ.get(k, "") for k in SECRET_ENVS]
    path = Path(out_dir) / f"{doc['run_date']}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(redact(json.dumps(doc, ensure_ascii=False, indent=1), list(secrets)) + "\n", encoding="utf-8")
    return path


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", default="phase0/results")
    ap.add_argument("--only", default=None, help="probe only ids starting with this prefix")
    ap.add_argument("--catalog", default="phase0/catalog.yaml")
    ap.add_argument("--baskets", default="phase0/baskets.yaml")
    args = ap.parse_args(argv)
    today = datetime.now(timezone.utc).date()
    try:
        catalog = load_catalog(Path(args.catalog))
        baskets = load_baskets(Path(args.baskets))
        if args.only:
            catalog = [e for e in catalog if e.id.startswith(args.only)]
            baskets = [b for b in baskets if f"basket:{b.local}".startswith(args.only)]
        doc = run_all(catalog, baskets, run_date=today)
    except Exception as exc:
        now = _now()
        doc = {"schema": "phase0-1", "run_date": today.isoformat(), "started_at": now, "finished_at": now, "seconds": 0.0,
               "runner": os.environ.get("GITHUB_RUN_ID", "local"), "fatal": f"{type(exc).__name__}: {exc}", "results": []}
    path = write_results(doc, Path(args.out))
    counts = Counter(r["status"] for r in doc["results"])
    print(f"{path}: {dict(sorted(counts.items()))}" + (f" FATAL {doc['fatal']}" if doc["fatal"] else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
