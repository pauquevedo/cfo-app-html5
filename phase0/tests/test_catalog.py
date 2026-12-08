from pathlib import Path
from phase0.probes.catalog import load_baskets, load_catalog
from phase0.probes.fetchers import FETCHERS

# stress.etf_flows y energy.grid_queue salen del spec: sus fuentes (ICI, LBNL) dan 403 y se descartan.
REQUIRED_METRICS = {
    "price.global_basket", "price.benchmarks", "price.concentration", "prices.stooq", "prices.twse",
    "valuation.capex_ocf", "credit.nfci_credit", "credit.cmdi", "credit.dgs10", "credit.ice_oas",
    "credit.baa10y", "credit.private_credit", "credit.issuer_bonds", "credit.banks", "credit.euro_yield",
    "stress.vix", "stress.margin_debt", "geo.china_etfs", "geo.tsmc_differential",
    "geo.usdcny", "geo.tsmc_revenue", "geo.korea_exports", "geo.sia_sales", "geo.memory_prices",
    "geo.gpu_rental", "geo.hk_liquidity", "energy.eu_power_price",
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
