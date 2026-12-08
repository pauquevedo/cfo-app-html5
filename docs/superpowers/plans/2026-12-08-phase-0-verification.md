# Phase 0 — Verification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Confirm with evidence every source, host and listing the design relies on, so that each metric leaves Phase 0 as confirmed, curated or dropped.

**Architecture:** Two throwaway tools and three documents. A single-file browser page tests CORS, caching and `localStorage` from `file://` and from a web address, against a disposable public repo. A small Python probe harness runs from GitHub Actions at 06:30 UTC on at least three mornings, records metadata about every source, feed and ticker, and commits one results file a day. A terms table, a browser report and the source table turn that evidence into decisions.

**Tech Stack:** HTML and plain JavaScript; Python 3.12 with requests, pandas, yfinance, feedparser, PyYAML and pytest; GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-08-cfo-app-design.md` (v2.0, approved 2026-12-08; sections 3, 4.1, 5, 6, 7, 8, 9 and 13). This plan replaces the Spanish draft of 8 December, which was written for v1.0 and never approved.

## Global Constraints

- English for every identifier, document and commit message.
- `pauquevedo/cfo-app-html5` stays private. The only public output of Phase 0 is two test files in the disposable repo `pauquevedo/cfo-cors-test`, pushed only after Pau says so in chat.
- No secret in any repo. `FRED_API_KEY` and `GEMINI_API_KEY` exist only as GitHub Actions secrets that Pau sets himself; he reported the FRED one as set on 8 December. FRED is probed twice: through its API with the key, which is the route the spec names, and through its keyless CSV download.
- A key never reaches a results file, a commit or a log line. Keys are added at request time, identifiers are recorded without them, and the results document is redacted before it is written.
- This session cannot call GitHub's Actions API (the proxy refuses those paths), so no step depends on it: a run is started by a push or by the schedule, and its outcome is read from the commit it pushes back and from the commit's check runs (`gh api repos/pauquevedo/cfo-app-html5/commits/<sha>/check-runs`, which the proxy allows).
- Python 3.12 in the workflow. A newer local Python is fine for running the tests.
- Results files hold metadata only: dates, counts, timings, names and error text. No downloaded price or series value is written anywhere.
- Never invent. A probe that fails is an `error` row. A terms cell that the provider's page does not settle is `unclear`.
- Schedule under test: 06:30 UTC, Monday to Saturday. "D-1" is the previous business day (Monday to Friday, no holiday calendar).
- Pinned model for the grounding probe: `gemini-4-carbon`. An answer is grounded only when its metadata holds at least one search query and one source.
- Every HTTP request sends `User-Agent: cfo-app-html5 phase0 pauquevedo@users.noreply.github.com`, times out after 30 seconds (Gemini: 120) and is not retried. SEC calls pause 0.2 s, Yahoo calls 0.5 s, and GDELT gets one request a run.
- Terms are paraphrased, with at most one quote under 15 words per source, the URL and the date read.
- Everything under `phase0/` is throwaway: Phase 1 reuses none of it without review. The documents under `docs/phase0/` are what survives.
- GitHub runs scheduled workflows only from `main`, so the harness is merged into `main` before the three mornings (Task 6), with Pau's go-ahead.

## Review Focus

Failure modes the spec implies and that are most likely to bite. Each has its check in the task named.

1. A source answers 200 with stale or empty data. It must come out `stale` or `empty`, never `ok`. *Task 2 tests.*
2. A source raises, hangs or rate-limits in the middle of a run. That probe becomes an `error` row, the rest still run, and the results file is written. *Task 5 tests.*
3. GitHub starts the scheduled run late, or skips a morning. The report shows each actual start time and lists the mornings without a run. *Task 7 tests.*
4. On the reader's side: a phone opens the HTML from a mail attachment, where scripts may not run, or the reader presses Update right after a publish. Each device is recorded, the link route is tested beside the file route, and the cache delay is measured on both hosts. *Task 1 matrix and cache test.*
5. An error message quotes the request URL, and with it a key. The results document is redacted before it is written. *Task 3 and Task 5 tests.*

## Hypotheses under test

1. Yahoo rate-limits or blocks GitHub Actions addresses (spec 7.4).
2. Stooq no longer answers without a key (spec 7.4).
3. FRED returns about three years of the ICE spreads (spec 7.2). `BAA10Y`, daily and long, is tested as a possible daily credit gauge; it is a candidate that the spec does not list.
4. Some daily series are not yet at D-1 at 06:30 UTC (spec 13).
5. `raw.githubusercontent.com` caches for some minutes and can rate-limit; GitHub Pages is the first choice (spec 4.1).
6. Gemini 4 Carbon grounds short and long prompts alike (spec 3).
7. The feed URLs, the TWSE field names and the tickers in this plan are recalled, not verified. The dry runs in Task 6 correct them, and each correction is committed with the evidence.
8. FRED's API with the key and its keyless CSV download return the same dates for the same series. The pipeline will use the API.

## What Pau does

1. Creates the public repo `cfo-cors-test` and switches on GitHub Pages (about 3 minutes; Claude gives the clicks).
2. Adds the `GEMINI_API_KEY` secret to `cfo-app-html5` (about 2 minutes; Claude gives the clicks, Pau pastes the key himself). He reported the `FRED_API_KEY` secret as set on 8 December; the dry run confirms its name and value.
3. Says yes to merging the harness into `main`, so the schedule can run.
4. Opens the test page in the seven cases of Task 1 and pastes each result (about 20 minutes).
5. Approves the spec changes that come out of the source table.
6. Deletes `cfo-cors-test` at the end.

## File structure

```
phase0/
  __init__.py
  browser/cors-test.html        # Task 1: the test page
  browser/test.json             # Task 1: {"version": 1, "generated": "<ISO UTC>"}
  requirements.txt              # Task 2
  catalog.yaml                  # Task 4: what to probe
  baskets.yaml                  # Task 4: basket candidates with tickers
  probes/__init__.py
  probes/model.py               # Task 2: ProbeResult and the status rules
  probes/fetchers.py            # Task 3: one fetcher per kind
  probes/catalog.py             # Task 4: loaders
  probes/run.py                 # Task 5: runs everything, writes one results file
  probes/report.py              # Task 7: aggregates the results files
  results/YYYY-MM-DD.json       # written by the scheduled runs
  results/dry/YYYY-MM-DD.json   # written by dry runs
  results/_status.log           # one line per run with the outcome of each step
  dry-run.txt                   # Task 6: a timestamp that each dry-run commit rewrites
  tests/__init__.py
  tests/test_model.py, test_fetchers.py, test_catalog.py, test_run.py, test_report.py, test_docs.py
.github/workflows/phase0-probes.yml   # Task 6
docs/phase0/probe-report.md     # Task 7, generated
docs/phase0/terms.md            # Task 8
docs/phase0/browser-report.md   # Task 9
docs/phase0/source-table.md     # Task 9: the gate deliverable
```

Work happens on the branch `phase-0`. All commands run from the repo root.

---

### Task 1: Browser test kit (CORS, cache, storage)

**Files:**
- Create: `phase0/browser/cors-test.html`, `phase0/browser/test.json`
- In `pauquevedo/cfo-cors-test`: copies of both files at the repo root

**Interfaces:**
- Produces: the pasted results that Task 9 records in `docs/phase0/browser-report.md`.

- [ ] **Step 1: Pau creates the test repo.** Public repo `pauquevedo/cfo-cors-test`, with GitHub Pages on, source branch `main`, folder `/`. Claude gives the clicks in chat.

- [ ] **Step 2: Write `phase0/browser/test.json`** with `{"version": 1, "generated": "<current time, ISO UTC>"}`.

- [ ] **Step 3: Write `phase0/browser/cors-test.html`.** One file, no external resource. On load, and on a "Run again" button, it fetches four URLs: `https://raw.githubusercontent.com/pauquevedo/cfo-cors-test/main/test.json` and `https://pauquevedo.github.io/cfo-cors-test/test.json`, each with and without `?t=<timestamp>`. For each it shows success or the exact error message, the latency in ms, the `version` read, and the `cache-control`, `age` and `etag` headers when the browser exposes them. It also saves `{saved: <time>, json: <last good JSON>}` in `localStorage` inside a try/catch and shows what the previous load saved; when every fetch fails, it shows the stored JSON and says so. It prints `location.protocol`, `navigator.onLine` and `navigator.userAgent`. A "Copy results" button copies everything as plain text; a selected text area is the fallback when the clipboard is refused.

- [ ] **Step 4: Check that the page loads nothing external.**

Run: `grep -nE '(src|href)="https?://' phase0/browser/cors-test.html`
Expected: no output.

- [ ] **Step 5: With Pau's go-ahead, push both files to the test repo and check both hosts.**

Run: `curl -s https://raw.githubusercontent.com/pauquevedo/cfo-cors-test/main/test.json` and `curl -s https://pauquevedo.github.io/cfo-cors-test/test.json`
Expected: both print the JSON with `"version": 1`.
Run: the same two with `curl -sI`
Expected: both show `access-control-allow-origin: *`.

- [ ] **Step 6: Pau runs the matrix** and pastes "Copy results" for each case.

| # | Device | Browser | How it is opened |
|---|---|---|---|
| 1 | Mac | Chrome | the downloaded file, double-click |
| 2 | Mac | Safari | the downloaded file, double-click |
| 3 | Windows PC | Edge | the downloaded file, double-click |
| 4 | Windows PC | Chrome | the downloaded file, double-click |
| 5 | iPad | Safari | (a) the link `https://pauquevedo.github.io/cfo-cors-test/cors-test.html`; (b) the file, from a mail attachment and from the Files app |
| 6 | Android phone | Chrome | (a) the link; (b) the file, from a mail attachment and from Files |
| 7 | Any of 1 to 4 | the same | a second open with the network off |

- [ ] **Step 7: Cache test.** Claude pushes `test.json` with `"version": 2` and notes the time. In case 1, Pau presses "Run again" once a minute until all four URLs show version 2. Record the delay for each URL.

- [ ] **Step 8: Commit.**

```bash
git add phase0/browser && git commit -m "phase 0: browser test page for CORS, cache and storage"
```

---

### Task 2: Result model and status rules

**Files:**
- Create: `phase0/__init__.py`, `phase0/probes/__init__.py`, `phase0/tests/__init__.py` (all empty), `phase0/requirements.txt`, `phase0/probes/model.py`
- Test: `phase0/tests/test_model.py`

**Interfaces:**
- Produces:

```python
Status = Literal["ok", "short", "stale", "empty", "error", "skipped"]
Frequency = Literal["daily", "weekly", "monthly", "quarterly", "annual", "news", "none"]

@dataclass
class ProbeResult:
    id: str; source: str; identifier: str
    status: Status
    first: date | None; last: date | None
    n_obs: int; years: float          # (last - first).days / 365.25, or 0.0
    d1: bool | None                   # daily only: last >= previous_business_day(run_date)
    seconds: float; error: str | None # error text cut to 300 characters
    meta: dict

def previous_business_day(d: date) -> date
def business_days_after(last: date, run_date: date) -> int     # weekdays d with last < d <= run_date
def evaluate(dates: Sequence[date], *, id: str, source: str, identifier: str, frequency: Frequency,
             min_years: float, run_date: date, seconds: float, meta: dict | None = None) -> ProbeResult
def error_result(id: str, source: str, identifier: str, error: str, seconds: float) -> ProbeResult
def skipped_result(id: str, source: str, identifier: str, reason: str) -> ProbeResult
def check_result(id: str, source: str, identifier: str, *, passed: bool, detail: str | None,
                 seconds: float, meta: dict) -> ProbeResult       # "ok" or "error", for probes without dates
```

Rules for `evaluate`: `empty` when there are no dates. `stale` when the last date is older than 3 business days (daily), 10 business days (weekly), 75 calendar days (monthly), 140 (quarterly), 500 (annual) or 7 (news); `none` is never stale. `short` when `years < min_years`. When several apply, the order is `empty`, `stale`, `short`, `ok`. For daily series `meta["ahead"]` is true when the last date is the run date or later. `check_result` puts `detail` in `error` when it fails, and `skipped_result` puts the reason there.

- [ ] **Step 1: Write `phase0/requirements.txt`** with `requests`, `pandas`, `yfinance`, `feedparser`, `PyYAML` and `pytest`, install them, and pin each to the installed version with `==`.

- [ ] **Step 2: Write the failing tests.**

```python
from datetime import date
from phase0.probes.model import (business_days_after, check_result, error_result, evaluate,
                                 previous_business_day, skipped_result)

RUN = date(2026, 12, 10)  # a Thursday

def ev(dates, frequency="daily", min_years=10):
    return evaluate(dates, id="x", source="s", identifier="i", frequency=frequency,
                    min_years=min_years, run_date=RUN, seconds=0.1)

def test_previous_business_day_skips_the_weekend():
    assert previous_business_day(RUN) == date(2026, 12, 9)
    assert previous_business_day(date(2026, 12, 14)) == date(2026, 12, 11)

def test_business_days_after_counts_weekdays_only():
    assert business_days_after(date(2026, 12, 4), RUN) == 4
    assert business_days_after(date(2026, 12, 9), RUN) == 1

def test_fresh_long_daily_series_is_ok_with_d1():
    r = ev([date(2010, 1, 4), date(2026, 12, 9)])
    assert (r.status, r.d1, r.n_obs, r.meta["ahead"]) == ("ok", True, 2, False)
    assert r.years > 16.9
    assert ev([date(2010, 1, 4), date(2026, 12, 10)]).meta["ahead"] is True

def test_daily_series_goes_stale_after_three_business_days():
    assert ev([date(2010, 1, 4), date(2026, 12, 4)]).status == "stale"
    monday = ev([date(2010, 1, 4), date(2026, 12, 7)])
    assert (monday.status, monday.d1) == ("ok", False)

def test_weekly_series_goes_stale_after_ten_business_days():
    assert ev([date(2000, 1, 7), date(2026, 11, 27)], frequency="weekly").status == "ok"
    assert ev([date(2000, 1, 7), date(2026, 11, 20)], frequency="weekly").status == "stale"
    assert ev([date(2000, 1, 7), date(2026, 11, 27)], frequency="weekly").d1 is None

def test_calendar_thresholds():
    assert ev([date(2000, 1, 31), date(2026, 9, 30)], frequency="monthly").status == "ok"     # 71 days
    assert ev([date(2000, 1, 31), date(2026, 9, 25)], frequency="monthly").status == "stale"  # 76 days
    assert ev([date(2026, 12, 3)], frequency="news", min_years=0).status == "ok"              # 7 days
    assert ev([date(2026, 12, 2)], frequency="news", min_years=0).status == "stale"           # 8 days
    assert ev([date(2020, 1, 1)], frequency="none", min_years=0).status == "ok"

def test_short_history_and_precedence():
    assert ev([date(2023, 12, 11), date(2026, 12, 9)]).status == "short"
    assert ev([date(2023, 12, 11), date(2026, 12, 9)], min_years=0).status == "ok"
    assert ev([date(2023, 12, 11), date(2026, 12, 4)]).status == "stale"
    assert ev([]).status == "empty"

def test_error_skipped_and_check_results():
    assert error_result("x", "s", "i", "boom " * 100, 1.0).error == ("boom " * 100)[:300]
    assert skipped_result("x", "s", "i", "GEMINI_API_KEY not set").status == "skipped"
    assert check_result("x", "s", "i", passed=False, detail="marker missing", seconds=0.2, meta={}).status == "error"
    assert check_result("x", "s", "i", passed=True, detail=None, seconds=0.2, meta={}).status == "ok"
```

- [ ] **Step 3: Run them and see them fail.**

Run: `pytest phase0/tests/test_model.py -q`
Expected: FAIL, `ModuleNotFoundError: No module named 'phase0.probes.model'`

- [ ] **Step 4: Implement `phase0/probes/model.py`** to the interface and rules above.

- [ ] **Step 5: Run them and see them pass.**

Run: `pytest phase0/tests/test_model.py -q`
Expected: 8 passed

- [ ] **Step 6: Commit.**

```bash
git add phase0 && git commit -m "phase 0: probe result model and status rules"
```

---

### Task 3: Fetchers

**Files:**
- Create: `phase0/probes/fetchers.py`
- Test: `phase0/tests/test_fetchers.py`

**Interfaces:**
- Consumes: nothing from Task 2.
- Produces:

```python
class MissingKey(Exception): ...

@dataclass
class Fetched:
    dates: list[date]     # ascending dates of non-null observations, or of feed items
    meta: dict

def parse_csv_dates(text: str, date_col: int | str, value_col: int | str, missing: str = ".") -> list[date]
def parse_json_dates(payload, records_path: list[str], date_field: str | None, where: dict | None = None,
                     date_format: str | None = None, value_field: str | None = None, missing: str = ".") -> list[date]
def parse_feed(text: str) -> tuple[list[date], str | None]      # item dates and the first title
def parse_gdelt(payload: dict) -> list[date]                     # from articles[].seendate
def parse_grounding(payload: dict) -> dict                       # grounded, queries, sources, model
def summarize_history(df: pd.DataFrame) -> tuple[list[date], float | None]   # dates with a Close; mean Close x Volume, last 60 rows
def name_matches(expected: str, found: str | None) -> bool
def redact(text: str, secrets: Iterable[str]) -> str            # every secret of 8 characters or more becomes ***

def fetch_csv(url: str, date_col: int | str, value_col: int | str, missing: str = ".") -> Fetched
def fetch_json(url: str, records_path: list[str], date_field: str | None, where: dict | None = None,
               date_format: str | None = None, value_field: str | None = None, key_env: str | None = None) -> Fetched
def fetch_yahoo(symbol: str) -> Fetched                # meta: name, currency, avg_value_60d
def fetch_feed(url: str) -> Fetched                    # meta: items, first_title
def fetch_gdelt(query: str, domains: list[str]) -> Fetched      # meta: items
def fetch_page(url: str, marker: str | None = None, min_bytes: int = 0) -> Fetched   # meta: http_status, bytes, passed, detail
def fetch_gemini(model: str, prompt: str) -> Fetched   # meta: parse_grounding(...) plus passed; raises MissingKey

FETCHERS: dict[str, Callable[..., Fetched]] = {"csv": fetch_csv, "json": fetch_json, "yahoo": fetch_yahoo,
    "feed": fetch_feed, "gdelt": fetch_gdelt, "page": fetch_page, "gemini": fetch_gemini}
```

Decisions the tests do not fix:
- `parse_csv_dates` accepts a column position or a header name and returns `[]` for a body that is not CSV. `fetch_csv` then puts the first 80 characters of the body in `meta["body_head"]`, so a "key required" page is recorded.
- `date_format`: `None` is ISO `YYYY-MM-DD`; `"roc_yyymm"` and `"roc_yyymmdd"` are Taiwan calendar dates (year + 1911), and a month maps to its first day. When `date_field` is `None` the records are date strings.
- `value_field`: a record whose value equals `missing` is not an observation. FRED's API sends `"."` for a day without a value.
- `key_env` names an environment variable. Its value is sent as the query parameter `api_key` at request time and is stored nowhere; when the variable is unset, `fetch_json` raises `MissingKey`.
- `name_matches`: the first word of three letters or more in `expected` appears in `found`, ignoring case.
- `fetch_gdelt` calls `https://api.gdeltproject.org/api/v2/doc/doc` with `mode=artlist`, `format=json`, `maxrecords=250`, `timespan=24h`, `sort=datedesc`, and the query followed by `(domainis:a OR domainis:b ...)`.
- `fetch_gemini` posts to `https://generativelanguage.googleapis.com/v1beta/models/<model>:generateContent` with the header `x-goog-api-key` from the environment variable `GEMINI_API_KEY` and the body `{"contents": [{"parts": [{"text": prompt}]}], "tools": [{"google_search": {}}]}`. `passed` is the `grounded` flag.
- `fetch_yahoo` uses `yfinance` with the full history and adjusted prices.
- `fetch_page` passes when the status is 200, the marker (if any) is in the body and the body has at least `min_bytes` bytes; `detail` names the check that failed, for example `marker missing`.

- [ ] **Step 1: Write the failing tests.**

```python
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
```

- [ ] **Step 2: Run them and see them fail.**

Run: `pytest phase0/tests/test_fetchers.py -q`
Expected: FAIL, `ModuleNotFoundError: No module named 'phase0.probes.fetchers'`

- [ ] **Step 3: Implement `phase0/probes/fetchers.py`** to the interface and the decisions above. All network calls go through one helper that sets the User-Agent and the timeout from Global Constraints and applies the pauses by host.

- [ ] **Step 4: Run them and see them pass.**

Run: `pytest phase0/tests/test_fetchers.py -q`
Expected: 9 passed

- [ ] **Step 5: Commit.**

```bash
git add phase0 && git commit -m "phase 0: fetchers and parsers for every probe kind"
```

---

### Task 4: Catalog and baskets

**Files:**
- Create: `phase0/catalog.yaml`, `phase0/baskets.yaml`, `phase0/probes/catalog.py`
- Test: `phase0/tests/test_catalog.py`

**Interfaces:**
- Consumes: `FETCHERS` from Task 3 (its keys are the valid kinds).
- Produces:

```python
@dataclass
class Entry:
    id: str; metric: str; source: str; kind: str; params: dict; frequency: str; min_years: float = 10

@dataclass
class Basket:
    name: str; layer: str; sublayer: str; region: str; local: str; us: str | None

def load_catalog(path: Path) -> list[Entry]     # ValueError naming the entry when a field is missing
def load_baskets(path: Path) -> list[Basket]
```

**Catalog content.** `params` are the keyword arguments of the entry's fetcher. URL patterns:

- FRED, kind `csv`: `https://fred.stlouisfed.org/graph/fredgraph.csv?id=<SERIES>`, columns 0 and 1.
- FRED API, kind `json`: `https://api.stlouisfed.org/fred/series/observations?series_id=<SERIES>&file_type=json`, path `observations`, date field `date`, value field `value`, `key_env` `FRED_API_KEY`. Every FRED row in the table below has a twin through this route, with the id `fredapi_<series>` and the same metric, frequency and `min_years`.
- Stooq, kind `csv`: `https://stooq.com/q/d/l/?s=<symbol>&i=d`, columns 0 and 4.
- ECB, kind `csv`: `https://data-api.ecb.europa.eu/service/data/<FLOW>/<KEY>?format=csvdata`, columns `TIME_PERIOD` and `OBS_VALUE`.
- EDGAR concept, kind `json`: `https://data.sec.gov/api/xbrl/companyconcept/CIK<10 digits>/us-gaap/<Tag>.json`, path `units` then `USD` (`USD/shares` for a per-share tag), date field `end`.
- TWSE, kind `json`: `https://openapi.twse.com.tw/v1<path>`, top-level list.

Where the table gives a pattern such as `yahoo_<symbol>`, the id is the symbol in lower case with `^` dropped and other punctuation as `_`: `yahoo_tsm`, `yahoo_2330_tw`, `yahoo_twd_x`, `stooq_spy_us`, `edgar_capex_msft`.

| id | metric | source | kind | identifier | frequency | min_years |
|---|---|---|---|---|---|---|
| `fred_vix` | `stress.vix` | fred | csv | `VIXCLS` | daily | 10 |
| `fred_dgs10` | `credit.dgs10` | fred | csv | `DGS10` | daily | 10 |
| `fred_nfci_credit` | `credit.nfci_credit` | fred | csv | `NFCICREDIT` | weekly | 10 |
| `fred_hy_oas`, `fred_ig_oas` | `credit.ice_oas` | fred | csv | `BAMLH0A0HYM2`, `BAMLC0A0CM` | daily | 0 |
| `fred_baa10y` | `credit.baa10y` | fred | csv | `BAA10Y` | daily | 10 |
| `fred_usdcny` | `geo.usdcny` | fred | csv | `DEXCHUS` | daily | 10 |
| `fred_usdtwd` | `geo.tsmc_differential` | fred | csv | `DEXTAUS` | daily | 10 |
| `fred_nasdaq100` | `dotcom.nasdaq100` | fred | csv | `NASDAQ100` | daily | 31 |
| `yahoo_<symbol>` | `price.global_basket` | yahoo | yahoo | SMH, SOXX, AIQ, BOTZ, NVDA, AVGO, AMD, TSM, MSFT, GOOGL, AMZN, META, ORCL, CRWV, PLTR | daily | 10 |
| `yahoo_<symbol>` | `price.benchmarks` | yahoo | yahoo | SPY, RSP | daily | 10 |
| `yahoo_vix` | `stress.vix` | yahoo | yahoo | `^VIX` | daily | 10 |
| `yahoo_ndx` | `dotcom.nasdaq100` | yahoo | yahoo | `^NDX` | daily | 31 |
| `yahoo_<symbol>` | `geo.china_etfs` | yahoo | yahoo | KWEB, FXI | daily | 10 |
| `yahoo_<symbol>` | `geo.tsmc_differential` | yahoo | yahoo | `2330.TW`, `TWD=X` | daily | 10 |
| `yahoo_cny_x` | `geo.usdcny` | yahoo | yahoo | `CNY=X` | daily | 10 |
| `yahoo_<symbol>` | `credit.private_credit` | yahoo | yahoo | BIZD, ARCC | daily | 10 |
| `yahoo_hyg` | `credit.issuer_bonds` | yahoo | yahoo | HYG | daily | 10 |
| `yahoo_<symbol>` | `credit.banks` | yahoo | yahoo | KBE, KRE, `EXV1.DE`, `^SX7E` | daily | 10 |
| `stooq_<name>` | `prices.stooq` | stooq | csv | `spy.us`, `nvda.us`, `^ndx`, `8035.jp` | daily | 10 |
| `twse_market_daily` | `prices.twse` | twse | json | `/exchangeReport/FMTQIK`, date `Date`, `roc_yyymmdd` | daily | 0 |
| `twse_stock_day_all` | `prices.twse` | twse | page | `/exchangeReport/STOCK_DAY_ALL`, marker `2330` | none | 0 |
| `twse_monthly_revenue` | `geo.tsmc_revenue` | twse | json | `/opendata/t187ap05_L`, where `公司代號` = `2330`, date `資料年月`, `roc_yyymm` | monthly | 0 |
| `edgar_capex_<t>`, `edgar_ocf_<t>` | `valuation.capex_ocf` | edgar | json | tags `PaymentsToAcquirePropertyPlantAndEquipment` and `NetCashProvidedByUsedInOperatingActivities` for MSFT 789019, GOOGL 1652044, AMZN 1018724, META 1326801, ORCL 1341439 | quarterly | 10 |
| `edgar_arcc_nav` | `credit.private_credit` | edgar | json | CIK 1287750, tag `NetAssetValuePerShare`, unit `USD/shares` | quarterly | 10 |
| `edgar_tsmc_filings` | `geo.tsmc_revenue` | edgar | json | `https://data.sec.gov/submissions/CIK0001046179.json`, path `filings.recent.filingDate`, no date field | monthly | 0 |
| `ecb_yield_10y` | `credit.euro_yield` | ecb | csv | flow `YC`, key `B.U2.EUR.4F.G_N_A.SV_C_YM.SR_10Y` | daily | 10 |
| `hkma_interbank` | `geo.hk_liquidity` | hkma | json | `https://api.hkma.gov.hk/public/market-data-and-statistics/daily-monetary-statistics/daily-figures-interbank-liquidity?pagesize=10`, path `result.records`, date `end_of_date` | daily | 0 |
| `eurostat_api` | `energy.eu_power_price` | eurostat | page | `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nrg_pc_205?format=JSON&lang=EN&geo=DE`, marker `"value"` | none | 0 |
| `nyfed_cmdi` | `credit.cmdi` | nyfed | page | `https://www.newyorkfed.org/research/policy/cmdi`, marker `CMDI` | none | 0 |
| `ssga_spy_holdings` | `price.concentration` | ssga | page | `https://www.ssga.com/us/en/intermediary/library-content/products/fund-data/etfs/us/holdings-daily-us-en-spy.xlsx`, `min_bytes` 20000 | none | 0 |
| `finra_margin` | `stress.margin_debt` | finra | page | `https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics`, marker `Debit Balances` | none | 0 |
| `ici_etf_flows` | `stress.etf_flows` | ici | page | `https://www.ici.org/research/stats/etf_flows`, marker `ETF` | none | 0 |
| `lbnl_queues` | `energy.grid_queue` | lbnl | page | `https://emp.lbl.gov/queues`, marker `Queued Up` | none | 0 |
| `tsmc_revenue_page` | `geo.tsmc_revenue` | tsmc | page | `https://pr.tsmc.com/english/news/3349`, marker `Revenue` | none | 0 |
| `sia_sales_page` | `geo.sia_sales` | sia | page | `https://www.semiconductors.org/global-semiconductor-sales-increase-5-9-month-to-month-in-october/`, marker `sales` | none | 0 |
| `koreatimes_exports` | `geo.korea_exports` | koreatimes | page | `https://www.koreatimes.co.kr/economy/20261021/exports-double-in-1st-20-days-of-october-on-robust-chip-shipments`, marker `exports` | none | 0 |
| `trendforce_press` | `geo.memory_prices` | trendforce | page | `https://www.trendforce.com/presscenter/news/20260930-13258.html`, marker `TrendForce` | none | 0 |
| `silicondata_h100` | `geo.gpu_rental` | silicondata | page | `https://www.silicondata.com/products/silicon-index/h100`, marker `H100` | none | 0 |
| `getdeploying_gpu` | `geo.gpu_rental` | getdeploying | page | `https://getdeploying.com/gpu-price-index`, marker `GPU` | none | 0 |
| `feed_<name>` | `news.feeds` | see below | feed | see below | news | 0 |
| `gdelt_allowlist` | `news.discovery` | gdelt | gdelt | query `"data center" OR semiconductor OR "artificial intelligence"`; domains cnbc.com, theregister.com, datacenterdynamics.com, focustaiwan.tw, en.yna.co.kr, koreatimes.co.kr | news | 0 |
| `gemini_short`, `gemini_long` | `ai.gemini_grounding` | gemini_api | gemini | model `gemini-4-carbon`; prompts below | none | 0 |

Feeds, each with its own `source`. The first four URLs are well known; the rest are candidates:

| id | source | URL |
|---|---|---|
| `feed_sec_8k_nvda` | edgar | `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001045810&type=8-K&dateb=&owner=include&count=10&output=atom` |
| `feed_fed_press` | fed | `https://www.federalreserve.gov/feeds/press_all.xml` |
| `feed_ecb_press` | ecb | `https://www.ecb.europa.eu/rss/press.html` |
| `feed_theregister_dc` | theregister | `https://www.theregister.com/data_centre/headlines.atom` |
| `feed_cnbc_tech` | cnbc | `https://www.cnbc.com/id/19854910/device/rss/rss.html` |
| `feed_bis` | bis | `https://www.bis.org/doclist/all_pressrels.rss` |
| `feed_dcd` | dcd | `https://www.datacenterdynamics.com/en/rss/` |
| `feed_focustaiwan` | focustaiwan | `https://focustaiwan.tw/rss` |
| `feed_yonhap` | yonhap | `https://en.yna.co.kr/RSS/news.xml` |
| `feed_koreatimes` | koreatimes | `https://www.koreatimes.co.kr/www/rss/biz.xml` |
| `feed_trendforce` | trendforce | `https://www.trendforce.com/feed` |
| `feed_sia` | sia | `https://www.semiconductors.org/feed/` |

Gemini prompts. Short: `What was TSMC's most recent monthly revenue, in NT$, and for which month? Search the web. Today is {run_date}.` Long: `{spec_section_10}` followed by the same question, to copy the size of a production prompt. The runner fills both placeholders: the run date, and the text of section 10 of the spec, from the heading `## 10.` to the heading `## 11.`.

**Baskets content,** from spec 5.2. `local` is the Yahoo symbol of the main listing; `us` is a share or ADR on a US exchange, or null. For names in the US region `us` is null.

```
energy / us / power_cooling:            Constellation CEG · Vistra VST · GE Vernova GEV · Vertiv VRT · Eaton ETN
energy / us / raw_materials:            Freeport-McMoRan FCX · MP Materials MP
energy / europe / power_cooling:        Siemens Energy ENR.DE · Schneider Electric SU.PA · ABB ABBN.SW · Legrand LR.PA · Prysmian PRY.MI
energy / asia_ex_china / power_cooling: Delta Electronics 2308.TW · HD Hyundai Electric 267260.KS · LS Electric 010120.KS · Doosan Enerbility 034020.KS · Hitachi 6501.T
chips / us / equipment:                 Applied Materials AMAT · Lam Research LRCX · KLA KLAC
chips / us / foundry:                   Intel INTC
chips / us / design_memory:             NVIDIA NVDA · AMD AMD · Broadcom AVGO · Marvell MRVL · Micron MU
chips / europe / equipment:             ASML ASML.AS (us ASML) · ASM International ASM.AS · BE Semiconductor BESI.AS
chips / europe / design_memory:         Infineon IFX.DE · STMicroelectronics STMPA.PA (us STM) · Arm ARM (us ARM)
chips / china_hk / equipment:           NAURA 002371.SZ · AMEC 688012.SS
chips / china_hk / foundry:             SMIC 0981.HK · Hua Hong 1347.HK
chips / china_hk / design_memory:       Cambricon 688256.SS · Hygon 688041.SS
chips / asia_ex_china / equipment:      Tokyo Electron 8035.T · Advantest 6857.T · Disco 6146.T · Lasertec 6920.T
chips / asia_ex_china / foundry:        TSMC 2330.TW (us TSM)
chips / asia_ex_china / design_memory:  MediaTek 2454.TW · SK Hynix 000660.KS · Samsung Electronics 005930.KS
infrastructure / us / network_servers:  Arista ANET · Cisco CSCO · Coherent COHR · Supermicro SMCI · Dell DELL
infrastructure / us / datacenters_neoclouds: Equinix EQIX · Digital Realty DLR · CoreWeave CRWV · Oracle ORCL
infrastructure / us / hyperscalers:     Microsoft MSFT · Amazon AMZN · Alphabet GOOGL · Meta META
infrastructure / europe / network_servers: Nokia NOKIA.HE (us NOK)
infrastructure / europe / datacenters_neoclouds: Nebius NBIS (us NBIS) · OVHcloud OVH.PA
infrastructure / china_hk / network_servers: Innolight 300308.SZ · Eoptolink 300502.SZ · Foxconn Industrial Internet 601138.SS · Inspur 000977.SZ · Lenovo 0992.HK
infrastructure / china_hk / datacenters_neoclouds: GDS 9698.HK (us GDS) · Kingsoft Cloud 3896.HK (us KC)
infrastructure / china_hk / hyperscalers: Alibaba 9988.HK (us BABA) · Tencent 0700.HK · Baidu 9888.HK (us BIDU)
infrastructure / asia_ex_china / network_servers: Hon Hai 2317.TW · Quanta 2382.TW · Wiwynn 6669.TW · Wistron 3231.TW · Fujikura 5803.T
infrastructure / asia_ex_china / datacenters_neoclouds: SoftBank Group 9984.T · Naver 035420.KS
applications / us / applications:       Palantir PLTR · ServiceNow NOW · Salesforce CRM · Adobe ADBE
applications / europe / applications:   SAP SAP.DE (us SAP)
```

Layer 4 (Models) has no tickers; its question is answered by research in Task 9.

- [ ] **Step 1: Write the failing tests.**

```python
from pathlib import Path
from phase0.probes.catalog import load_baskets, load_catalog
from phase0.probes.fetchers import FETCHERS

REQUIRED_METRICS = {
    "price.global_basket", "price.benchmarks", "price.concentration", "prices.stooq", "prices.twse",
    "valuation.capex_ocf", "credit.nfci_credit", "credit.cmdi", "credit.dgs10", "credit.ice_oas",
    "credit.baa10y", "credit.private_credit", "credit.issuer_bonds", "credit.banks", "credit.euro_yield",
    "stress.vix", "stress.margin_debt", "stress.etf_flows", "geo.china_etfs", "geo.tsmc_differential",
    "geo.usdcny", "geo.tsmc_revenue", "geo.korea_exports", "geo.sia_sales", "geo.memory_prices",
    "geo.gpu_rental", "geo.hk_liquidity", "energy.grid_queue", "energy.eu_power_price",
    "dotcom.nasdaq100", "news.feeds", "news.discovery", "ai.gemini_grounding"}

def test_catalog_is_well_formed():
    entries = load_catalog(Path("phase0/catalog.yaml"))
    ids = [e.id for e in entries]
    assert len(ids) == len(set(ids))
    assert {e.kind for e in entries} <= set(FETCHERS)
    assert {e.frequency for e in entries} <= {"daily", "weekly", "monthly", "quarterly", "annual", "news", "none"}

def test_catalog_covers_the_spec():
    assert REQUIRED_METRICS <= {e.metric for e in load_catalog(Path("phase0/catalog.yaml"))}

def test_baskets_match_the_spec_table():
    baskets = load_baskets(Path("phase0/baskets.yaml"))
    assert len(baskets) == 84
    assert {b.layer for b in baskets} == {"energy", "chips", "infrastructure", "applications"}
    assert {b.region for b in baskets} == {"us", "europe", "china_hk", "asia_ex_china"}
    assert len({b.sublayer for b in baskets}) == 9
    assert sum(1 for b in baskets if b.us and b.us != b.local) == 9
    assert all(b.us is None for b in baskets if b.region == "us")

def test_a_missing_field_names_the_entry(tmp_path):
    bad = tmp_path / "catalog.yaml"
    bad.write_text("- id: x\n  metric: m\n  source: s\n  kind: csv\n  params: {}\n")
    try:
        load_catalog(bad)
    except ValueError as err:
        assert "x" in str(err) and "frequency" in str(err)
    else:
        raise AssertionError("expected ValueError")
```

- [ ] **Step 2: Run them and see them fail.**

Run: `pytest phase0/tests/test_catalog.py -q`
Expected: FAIL, `ModuleNotFoundError: No module named 'phase0.probes.catalog'`

- [ ] **Step 3: Implement `phase0/probes/catalog.py`** and write both YAML files from the tables above, one YAML entry per symbol, series or URL.

- [ ] **Step 4: Run them and see them pass.**

Run: `pytest phase0/tests/test_catalog.py -q`
Expected: 4 passed

- [ ] **Step 5: Commit.**

```bash
git add phase0 && git commit -m "phase 0: probe catalog and basket candidates"
```

---

### Task 5: Runner

**Files:**
- Create: `phase0/probes/run.py`
- Test: `phase0/tests/test_run.py`

**Interfaces:**
- Consumes: `evaluate`, `error_result`, `skipped_result`, `check_result` (Task 2); `Fetched`, `MissingKey`, `FETCHERS`, `name_matches` (Task 3); `Entry`, `Basket`, loaders (Task 4).
- Produces:

```python
def run_all(catalog: list[Entry], baskets: list[Basket], *, run_date: date, fetchers: dict = FETCHERS,
            timeout_s: float = 30, budget_s: float = 1200) -> dict
def write_results(doc: dict, out_dir: Path, secrets: Iterable[str] | None = None) -> Path
    # writes out_dir/<run_date>.json; secrets default to the values of FRED_API_KEY and GEMINI_API_KEY
def main(argv: list[str] | None = None) -> int
    # python -m phase0.probes.run [--out phase0/results] [--only PREFIX]
    #                             [--catalog phase0/catalog.yaml] [--baskets phase0/baskets.yaml]
```

The returned document is `{"schema": "phase0-1", "run_date", "started_at", "finished_at", "seconds", "runner", "fatal", "results": [...]}`, with UTC ISO times, `runner` taken from `GITHUB_RUN_ID` or `"local"`, `fatal` null, and each result a `ProbeResult` as a dict with ISO dates.

Decisions the tests do not fix:
- Each fetch runs in a worker thread and is abandoned after `timeout_s` (120 for kind `gemini`); its error text is then exactly `timeout`. An exception gives its own text, and `MissingKey` gives `skipped`.
- For kind `gemini` the runner fills `{run_date}` and `{spec_section_10}` in `params["prompt"]` before the call.
- Kinds `page` and `gemini` become `check_result(passed=meta["passed"], ...)`; the other kinds go through `evaluate`.
- Each basket symbol, `local` and `us`, becomes a result with id `basket:<symbol>`, source `yahoo`, frequency `daily` and `min_years` 0, and `meta["name_ok"] = name_matches(basket.name, meta["name"])`. A symbol that is also a catalog entry is fetched once and reported under both ids.
- Once `budget_s` has passed, every remaining probe is an error with the text `budget exceeded`.
- `write_results` runs `redact` over the serialized document before it writes the file.
- `main` uses today's UTC date. It catches any exception raised outside a probe, such as a catalog that does not load, and then writes a document whose `fatal` holds the error text and whose `results` is empty. It returns 0 whenever a file is written, and prints one line of counts by status.

- [ ] **Step 1: Write the failing tests.**

```python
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
```

- [ ] **Step 2: Run them and see them fail.**

Run: `pytest phase0/tests/test_run.py -q`
Expected: FAIL, `ModuleNotFoundError: No module named 'phase0.probes.run'`

- [ ] **Step 3: Implement `phase0/probes/run.py`** to the interface and the decisions above.

- [ ] **Step 4: Run the whole suite.**

Run: `pytest phase0/tests -q`
Expected: 27 passed

- [ ] **Step 5: Commit.**

```bash
git add phase0 && git commit -m "phase 0: probe runner with timeouts and one results file a day"
```

---

### Task 6: Workflow, dry runs and the schedule

**Files:**
- Create: `.github/workflows/phase0-probes.yml`, `phase0/dry-run.txt`

**Interfaces:**
- Consumes: `python -m phase0.probes.run --out <dir>` (Task 5).
- Produces: a bot commit after every probe run. A scheduled run adds `phase0/results/YYYY-MM-DD.json` on `main`; a dry run adds `phase0/results/dry/YYYY-MM-DD.json` on the branch it ran from. Every probe run appends a line to `phase0/results/_status.log`.

How runs start, since this session cannot call the Actions API: a push that touches `phase0/` runs the tests; when the last commit of the push has `[dry-run]` in its message, it also runs the probes, on that branch; the schedule runs the probes from `main`; Pau can press "Run workflow" in the Actions tab. Pushes made by the workflow's own token start no new run.

- [ ] **Step 1: Write the workflow.** Use the current major tag of each action.

```yaml
name: phase0-probes
on:
  schedule:
    - cron: "30 6 * * 1-6"
  workflow_dispatch:
  push:
    paths: ["phase0/**", ".github/workflows/phase0-probes.yml"]
concurrency: phase0-probes
jobs:
  test:
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: {python-version: "3.12"}
      - run: pip install -r phase0/requirements.txt
      - run: pytest phase0/tests -q
  probe:
    if: github.event_name != 'push' || contains(github.event.head_commit.message, '[dry-run]')
    runs-on: ubuntu-latest
    timeout-minutes: 30
    permissions: {contents: write}
    env:
      FRED_API_KEY: ${{ secrets.FRED_API_KEY }}
      GEMINI_API_KEY: ${{ secrets.GEMINI_API_KEY }}
      OUT: ${{ github.event_name == 'schedule' && 'phase0/results' || 'phase0/results/dry' }}
    steps:
      - uses: actions/checkout@v4
        with: {fetch-depth: 0}
      - uses: actions/setup-python@v5
        with: {python-version: "3.12"}
      - id: install
        continue-on-error: true
        run: pip install -r phase0/requirements.txt
      - id: probes
        if: steps.install.outcome == 'success'
        continue-on-error: true
        run: python -m phase0.probes.run --out "$OUT"
      - name: Commit results and status
        if: always()
        run: |
          mkdir -p phase0/results
          echo "$(date -u +%FT%TZ) ${{ github.event_name }} ${{ github.sha }} install=${{ steps.install.outcome }} probes=${{ steps.probes.outcome }}" >> phase0/results/_status.log
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add phase0/results
          git commit -m "phase 0: probe run $(date -u +%F), ${{ github.event_name }}"
          git pull --rebase origin "${{ github.ref_name }}"
          git push origin "HEAD:${{ github.ref_name }}"
```

- [ ] **Step 2: Check that it parses.**

Run: `python -c "import yaml; print(sorted(yaml.safe_load(open('.github/workflows/phase0-probes.yml'))['jobs']))"`
Expected: `['probe', 'test']`

- [ ] **Step 3: Push and see the tests pass on GitHub.**

```bash
git add .github && git commit -m "phase 0: probe workflow" && git push -u origin phase-0
```

Run, a few minutes later: `gh api repos/pauquevedo/cfo-app-html5/commits/$(git rev-parse HEAD)/check-runs --jq '.check_runs[] | [.name, .status, .conclusion] | @tsv'`
Expected: `test	completed	success`. A failure shows here without its log; reproduce it locally.

- [ ] **Step 4: Pau adds the `GEMINI_API_KEY` secret** (Settings → Secrets and variables → Actions → New repository secret). Claude gives the clicks; Pau pastes the key. A key made only for this repo is better than the one the Gemini skill uses, so that either can be revoked alone. He reported `FRED_API_KEY` as set on 8 December.

- [ ] **Step 5: First dry run, on `phase-0`.**

```bash
date -u +%FT%TZ > phase0/dry-run.txt
git add phase0/dry-run.txt && git commit -m "phase 0: dry run 1 [dry-run]" && git push
```

Wait for the bot's commit: poll `git fetch origin phase-0` once a minute, for up to 30 minutes, and then `git pull`.
Run: `tail -1 phase0/results/_status.log && python -c "import json,glob; d=json.load(open(sorted(glob.glob('phase0/results/dry/*.json'))[-1])); print(round(d['seconds']), d['fatal'], sorted({r['status'] for r in d['results']}))"`
Expected: `install=success probes=success`, under 1200 seconds, `None`, and the set of statuses. If no bot commit comes back within 30 minutes, read the commit's check runs as in Step 3 and ask Pau to paste the error from the Actions tab.

- [ ] **Step 6: Correct what was recalled wrongly.** For every `error`, `empty` or `skipped` row, read the error and decide. A wrong identifier, URL, field name or ticker is corrected in `catalog.yaml` or `baskets.yaml`: find the right one on the provider's own site, and say in the commit message what changed and why. A `skipped` row means the run did not see a key: check the secret's name with Pau. A real block or rate limit stays as it is, because that is the finding. Each correction commit rewrites `phase0/dry-run.txt`, carries `[dry-run]` and is read as in Step 5. At most three rounds.

- [ ] **Step 7: With Pau's go-ahead, merge `phase-0` into `main` and push.** From then on the schedule runs at 06:30 UTC, Monday to Saturday.

- [ ] **Step 8: Let the schedule run on at least three mornings.** Each day, check that a bot commit for that morning arrived on `main`; a morning without one is recorded as missed.

---

### Task 7: Probe report

**Files:**
- Create: `phase0/probes/report.py`
- Test: `phase0/tests/test_report.py`
- Generates: `docs/phase0/probe-report.md`

**Interfaces:**
- Consumes: the results files of Task 5.
- Produces:

```python
def load_results(results_dir: Path) -> list[dict]          # top-level *.json only, so dry runs do not count; sorted by run_date
def summarize(runs: list[dict]) -> list[dict]              # one row per probe id
def missing_mornings(runs: list[dict]) -> list[str]        # Monday-to-Saturday dates between the first and last run with no file
def render_markdown(rows: list[dict], runs: list[dict]) -> str
def main(argv: list[str] | None = None) -> int             # python -m phase0.probes.report --results phase0/results --out docs/phase0/probe-report.md
```

A row holds `id`, `source`, `identifier`, `days_ok`, `days_run`, `statuses` (in run order), `first` (earliest seen), `years` (largest seen), `d1_days`, `median_seconds`, `last_error` (the most recent error text seen) and the latest `meta`. The run log uses whole minutes. The markdown has six parts: a run log (`| date | start, UTC | minutes after 06:30 | run minutes |`), mornings without a run and runs that stopped with `fatal` (read with `.get`), series, basket listings (symbol, name, name check, currency, first date, average traded value), feeds and pages, and the Gemini grounding count.

- [ ] **Step 1: Write the failing tests.**

```python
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
```

- [ ] **Step 2: Run them and see them fail.**

Run: `pytest phase0/tests/test_report.py -q`
Expected: FAIL, `ModuleNotFoundError: No module named 'phase0.probes.report'`

- [ ] **Step 3: Implement `phase0/probes/report.py`.**

- [ ] **Step 4: Run them and see them pass.**

Run: `pytest phase0/tests/test_report.py -q`
Expected: 3 passed

- [ ] **Step 5: After the third scheduled morning, generate the report and commit.**

```bash
git pull origin main && python -m phase0.probes.report --results phase0/results --out docs/phase0/probe-report.md
git add phase0 docs/phase0/probe-report.md && git commit -m "phase 0: probe report over the scheduled mornings"
```

---

### Task 8: Terms table

**Files:**
- Create: `docs/phase0/terms.md`
- Test: `phase0/tests/test_docs.py`

**Interfaces:**
- Consumes: `load_catalog` (Task 4).
- Produces: the terms verdict per source that Task 9 copies into the source table.

The question for every source is the one the spec sets in 7.4: may a personal, non-commercial project show this to the public? The table is `| Source | Terms page | Read on | Public display | Attribution | Notes |`. `Source` is the catalog's `source` value. `Public display` is one of `allowed`, `allowed with attribution`, `derived values only`, `not allowed`, `unclear`. Rows: every `source` in the catalog, plus `tiingo` (its display licence, for decision D1), `entsoe` (needs a token, so it is not probed), `anthropic_api` and `gemini_api` (publishing model output). Under the `fred` row, add one line per series owner: ICE, Cboe, Moody's, Nasdaq, the Chicago Fed and the Board of Governors. For news outlets the question is the reuse of a headline with a link. The pages already read on 8 December are listed under "Sources" in the plan document "AI Cycle Monitor: global monitoring plan"; start from those.

- [ ] **Step 1: Write the test.** It is skipped until the document exists.

```python
from pathlib import Path
import pytest
from phase0.probes.catalog import load_catalog

TERMS = Path("docs/phase0/terms.md")
SOURCE_TABLE = Path("docs/phase0/source-table.md")
EXTRA_TERMS_ROWS = {"tiingo", "entsoe", "anthropic_api", "gemini_api"}
VERDICTS = ("allowed", "allowed with attribution", "derived values only", "not allowed", "unclear")
CURATED_METRICS = {"valuation.forward_pe", "valuation.capex_ai_revenue", "valuation.price_to_sales",
                   "credit.bank_exposure", "credit.financing_log", "credit.gpu_depreciation",
                   "stress.put_call", "stress.skew", "matrix.model_labs", "energy.entsoe"}

@pytest.mark.skipif(not TERMS.exists(), reason="written in Task 8")
def test_terms_cover_every_source():
    rows = {line.split("|")[1].strip(): line for line in TERMS.read_text().splitlines() if line.startswith("| ")}
    catalog = load_catalog(Path("phase0/catalog.yaml"))
    for source in {e.source for e in catalog} | EXTRA_TERMS_ROWS:
        assert source in rows, source
        assert "https://" in rows[source] and "2026-" in rows[source], source
        assert any(v in rows[source] for v in VERDICTS), source

@pytest.mark.skipif(not SOURCE_TABLE.exists(), reason="written in Task 9")
def test_source_table_covers_every_metric():
    text = SOURCE_TABLE.read_text()
    catalog = load_catalog(Path("phase0/catalog.yaml"))
    for metric in {e.metric for e in catalog} | CURATED_METRICS:
        row = next((line for line in text.splitlines() if f"`{metric}`" in line), None)
        assert row is not None, metric
        assert any(s in row for s in ("confirmed", "curated", "dropped")), metric
```

- [ ] **Step 2: Run it.**

Run: `pytest phase0/tests/test_docs.py -q`
Expected: 2 skipped

- [ ] **Step 3: Read each provider's terms page in full and write the row.** Use the provider's own page, never a summary by a third party. Where the page does not settle the question, write `unclear` and say in Notes what is missing.

- [ ] **Step 4: Run it again.**

Run: `pytest phase0/tests/test_docs.py -q`
Expected: 1 passed, 1 skipped

- [ ] **Step 5: Commit.**

```bash
git add docs/phase0/terms.md phase0/tests/test_docs.py && git commit -m "phase 0: terms for public display, source by source"
```

---

### Task 9: Source table, browser report and close

**Files:**
- Create: `docs/phase0/source-table.md`, `docs/phase0/browser-report.md`

**Interfaces:**
- Consumes: `docs/phase0/probe-report.md` (Task 7), `docs/phase0/terms.md` (Task 8), the pasted browser results (Task 1), and `test_source_table_covers_every_metric` (Task 8).
- Produces: the gate deliverable of spec section 13.

- [ ] **Step 1: Write `docs/phase0/browser-report.md`.** One row per case of the Task 1 matrix (raw and Pages, with and without the cache-buster: success, latency, version), the `localStorage` result, the offline result, the cache delays of Step 7, and three conclusions: which host to use, whether the file route works on phones, and what the app must do when storage is refused.

- [ ] **Step 2: Write `docs/phase0/source-table.md`** with these parts:
  1. Metrics: `| Metric | Status | Source and identifier | Frequency | History from | D-1 at 06:30 UTC | Terms | Note |`, one row per metric of the catalog and of `CURATED_METRICS`, the metric id in backticks, and a status of `confirmed`, `curated` or `dropped`. `confirmed` needs `ok` or `short` on every scheduled morning and a terms verdict other than `not allowed`. "History from" answers spec section 9: from when the metric can be back-tested.
  2. Research verdicts for the metrics without a probe: forward P/E, capex against AI revenue, price to sales, bank exposure, the financing log, GPU depreciation, put/call, skew, ENTSO-E, and whether any region has three listed pure plays for layer 4. Three more questions are answered here: whether FINRA's bond data can give the spreads of Oracle and CoreWeave bonds, where the New York Fed publishes the CMDI values as a file, and whether Hong Kong exchange filings have a feed.
  3. Baskets: per cell, the constituents confirmed (symbol, currency, first date, traded value), the names whose check failed and what was decided by hand, and the `thin` cells.
  4. News: the feeds that answered every morning, with their terms verdict.
  5. Evidence for the open decisions: D1 (what the terms allow a public tool), D5 (how Yahoo fared on local tickers against US-listed ones), D6 (hosting, from the browser report).
  6. Operations: run minutes, start delays, mornings missed, and the Gemini grounding count for the short and the long prompt.
  7. Proposed changes to the spec, as a numbered list Pau can accept or reject one by one.

- [ ] **Step 3: Run the document tests.**

Run: `pytest phase0/tests -q`
Expected: 32 passed

- [ ] **Step 4: Commit, push, and send both documents to Pau** with the proposed spec changes in the message.

```bash
git add docs/phase0 && git commit -m "phase 0: source table and browser report" && git push
```

- [ ] **Step 5: Close the phase after Pau's answer.** Apply the accepted changes to the spec as v2.1. Remove the `schedule` trigger from the workflow. Merge `phase-0` into `main`. Pau deletes `cfo-cors-test`.
