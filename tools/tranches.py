#!/usr/bin/env python3
"""Pau's own re-entry rules, applied to this week's lights: which tranche each green light unlocks.

config/allocation.json is optional and holds percentages only. It is never read by the page, the static export or the
daily job, and it is never published: this tool prints to the terminal and nowhere else.

Usage: python3 tools/tranches.py [config/allocation.json] [path/to/latest.json]
"""
import json
import sys
from pathlib import Path

SLEEVES = ("defensive", "core", "bonds", "tactical")
# The asset type each light's rule refers to (see the "Asset type the rule refers to" column on the page).
SLEEVE_OF = {"broad": "core", "credit": "core", "rates": "bonds", "turn": "tactical", "cash": "defensive"}
NAMES = {"broad": "Broad market discount", "credit": "Credit contagion", "rates": "Rates and bond volatility", "turn": "AI turn", "cash": "Cash drag"}


def _num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def validate(cfg):
    if not isinstance(cfg, dict):
        raise ValueError("the file must hold one JSON object")
    extra = set(cfg) - {"tranches", "split", "note"}
    if extra:
        raise ValueError(f"only tranches, split and note belong in this file, not {sorted(extra)}")
    t = cfg.get("tranches")
    if not (isinstance(t, int) and not isinstance(t, bool) and 1 <= t <= 20):
        raise ValueError("tranches must be a whole number from 1 to 20")
    s = cfg.get("split")
    if not isinstance(s, dict) or set(s) != set(SLEEVES):
        raise ValueError(f"split must name exactly the four sleeves: {', '.join(SLEEVES)}")
    for k, v in s.items():
        if not _num(v):
            raise ValueError(f"split {k} must be a number (a percentage)")
        if not 0 <= v <= 100:
            raise ValueError(f"split {k} must be between 0 and 100")
    if abs(sum(s.values()) - 100) > 0.01:
        raise ValueError("the four percentages of split must add up to 100")
    return cfg


def apply(cfg, data):
    """One row per light: its sleeve, the size of one tranche as a share of the cash, and whether it is unlocked."""
    rows = []
    for sig in (data.get("reentry") or {}).get("signals", []):
        sleeve = SLEEVE_OF.get(sig.get("id"))
        if not sleeve:
            continue
        size = round(cfg["split"][sleeve] / cfg["tranches"], 2)
        rows.append({"light": sig["id"], "status": sig.get("status"), "sleeve": sleeve, "tranche": size, "unlocked": sig.get("status") == "green"})
    return rows, round(sum(r["tranche"] for r in rows if r["unlocked"]), 2)


def main(argv):
    root = Path(__file__).resolve().parents[1]
    cfg_path = Path(argv[1]) if len(argv) > 1 else root / "config/allocation.json"
    data_path = Path(argv[2]) if len(argv) > 2 else root / "page/dist/data/latest.json"
    if not cfg_path.exists():
        print(f"No allocation file at {cfg_path}: nothing to apply. The page and the export stay neutral either way.")
        return 0
    cfg = validate(json.loads(cfg_path.read_text()))
    data = json.loads(data_path.read_text())
    rows, total = apply(cfg, data)
    re_ = data.get("reentry") or {}
    print(f"Your rules, week to {re_.get('week_ending')} ({'final' if re_.get('final') else 'provisional'}): {cfg['tranches']} tranches per sleeve.")
    for r in rows:
        print(f"  {NAMES[r['light']]:<28} {str(r['status']):<6} {r['sleeve']:<10} one tranche = {r['tranche']}% of the cash  {'UNLOCKED' if r['unlocked'] else '-'}")
    print(f"Unlocked this week: {total}% of the cash.")
    print("Your own percentages, applied mechanically to the lights. Not investment advice.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
