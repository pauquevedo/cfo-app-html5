import datetime as dt

import numpy as np
import pandas as pd

from live import regions


def frame(seed=0, n=400, end="2026-12-10"):
    idx = pd.bdate_range(end=end, periods=n)
    rng = np.random.default_rng(seed)
    close = 100 * np.cumprod(1 + rng.normal(0.0004, 0.01, n))
    return pd.DataFrame({"Close": close, "Adj Close": close}, index=idx)


def test_every_region_and_symbol_list():
    ids = [r["id"] for r in regions.REGIONS]
    assert ids == ["eu", "apac", "cn", "es"]
    syms = regions.symbols()
    assert len(syms) == len(set(syms))
    assert "^IBEX" in syms and "000001.SS" in syms and "2330.TW" in syms
    for r in regions.REGIONS:
        assert r["lead"] in [it["sym"] for it in r["items"]]


def test_build_block():
    today = dt.date(2026, 12, 11)
    prices = {s: frame(n) for n, s in enumerate(regions.symbols()) if s != "^HSCE"}
    errors = []
    rates = pd.Series(np.linspace(2.0, 3.0, 50), index=pd.date_range("2022-10-31", periods=50, freq="ME"))
    out = regions.build(prices, today, dt.date(2026, 10, 1), dt.date(2026, 1, 1), errors,
                        fred_fetch=lambda sid: rates, info_getter=lambda sym, keys, errs: {"trailingPE": 15.0, "dividendYield": 3.1, "marketCap": 1e11})
    assert set(out) == {"eu", "apac", "cn", "es"}
    es = out["es"]
    ibex = next(x for x in es["items"] if x["sym"] == "^IBEX")
    assert ibex["last_date"] == "2026-12-10" and ibex["ch"]["ytd"] is not None and len(ibex["daily"]) == 70
    stock = next(x for x in es["items"] if x["grp"] == "stock")
    assert stock["pe"] == 15.0 and stock["dy"] == 3.1 and stock["sector"]
    assert es["pe_median"] == 15.0 and es["breadth"]["n"] > 10
    assert [r["key"] for r in es["rates"]] == ["es", "de"] and es["rates"][0]["date"] == "2026-11"
    assert any("^HSCE" in e for e in errors)
    assert out["cn"]["rates"] == []


def test_session_of_the_run_day_is_left_out():
    today = dt.date(2026, 12, 10)
    rec = regions.record(regions.REGIONS[3]["items"][0], frame(1), today, dt.date(2026, 10, 1), dt.date(2026, 1, 1))
    assert rec["last_date"] == "2026-12-09"
