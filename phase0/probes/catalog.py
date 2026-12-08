"""Loaders for what Phase 0 probes (throwaway)."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import yaml

ENTRY_FIELDS = ("id", "metric", "source", "kind", "params", "frequency")
BASKET_FIELDS = ("name", "layer", "sublayer", "region", "local", "us")


@dataclass
class Entry:
    id: str
    metric: str
    source: str
    kind: str
    params: dict
    frequency: str
    min_years: float = 10


@dataclass
class Basket:
    name: str
    layer: str
    sublayer: str
    region: str
    local: str
    us: str | None


def _load(path: Path) -> list[dict]:
    data = yaml.safe_load(Path(path).read_text(encoding="utf-8")) or []
    if not isinstance(data, list):
        raise ValueError(f"{path}: expected a list")
    return data


def load_catalog(path: Path) -> list[Entry]:
    out = []
    for raw in _load(path):
        missing = [f for f in ENTRY_FIELDS if f not in raw]
        if missing:
            raise ValueError(f"catalog entry {raw.get('id')!r} lacks {', '.join(missing)}")
        out.append(Entry(**{k: raw[k] for k in ENTRY_FIELDS}, min_years=float(raw.get("min_years", 10))))
    return out


def load_baskets(path: Path) -> list[Basket]:
    out = []
    for raw in _load(path):
        missing = [f for f in BASKET_FIELDS if f not in raw]
        if missing:
            raise ValueError(f"basket entry {raw.get('name')!r} lacks {', '.join(missing)}")
        out.append(Basket(**{k: raw[k] for k in BASKET_FIELDS}))
    return out
