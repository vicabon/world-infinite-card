#!/usr/bin/env python3
"""Strict schema, foreign-key, invariant, and anti-shrinkage validator for data/*.json."""
from __future__ import annotations

from datetime import date
import json
from pathlib import Path
import sys
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"

VALID_TIERS = {"A", "B", "C"}
VALID_NETWORKS = {"Visa", "Mastercard"}
VALID_CARD_TYPES = {"credit_card", "debit_card"}
VALID_CARD_STATUS = {"active", "legacy_existing_only", "merging_to_taishin", "terminating_2026_12_31"}
VALID_INCLUSION_TAGS = {"standard", "debit_infinite", "tier_equivalent", "independent_issuer"}


def _load(name: str) -> Dict[str, Any]:
    with open(DATA_DIR / name, encoding="utf-8") as f:
        return json.load(f)


def _valid_period(period: dict) -> bool:
    try:
        start, end = period["from"], period["to"]
        return date.fromisoformat(start).isoformat() == start and date.fromisoformat(end).isoformat() == end and start <= end
    except (KeyError, TypeError, ValueError):
        return False


def validate_all(data_dir: Path = DATA_DIR, previous_card_count: Optional[int] = None) -> List[str]:
    """Validate all JSON datasets and return a list of human-readable errors (empty = pass)."""
    errors: List[str] = []
    required_files = [
        "banks.json",
        "network_baselines.json",
        "shared_policies.json",
        "cards.json",
        "fingerprints.json",
        "changelog.json",
        "health.json",
    ]
    for fn in required_files:
        if not (data_dir / fn).exists():
            errors.append(f"Missing data file: {fn}")
    if errors:
        return errors

    banks_data = json.loads((data_dir / "banks.json").read_text(encoding="utf-8"))
    nets_data = json.loads((data_dir / "network_baselines.json").read_text(encoding="utf-8"))
    pols_data = json.loads((data_dir / "shared_policies.json").read_text(encoding="utf-8"))
    cards_data = json.loads((data_dir / "cards.json").read_text(encoding="utf-8"))
    changelog_data = json.loads((data_dir / "changelog.json").read_text(encoding="utf-8"))
    health_data = json.loads((data_dir / "health.json").read_text(encoding="utf-8"))

    banks = banks_data.get("banks", [])
    listed_37 = [b for b in banks if b.get("is_listed_37_bank") is True]
    if len(listed_37) != 37:
        errors.append(f"Expected exactly 37 listed banks, got {len(listed_37)}")

    bank_ids = set()
    for b in banks:
        bid = b.get("id")
        if not bid or bid in bank_ids:
            errors.append(f"Duplicate or missing bank id: {bid}")
        bank_ids.add(bid)
        if b.get("tier") not in VALID_TIERS:
            errors.append(f"Bank {bid} invalid tier: {b.get('tier')}")
        if not b.get("official_url", "").startswith("https://"):
            errors.append(f"Bank {bid} invalid official_url: {b.get('official_url')}")

    for b in banks:
        target = b.get("merged_into_bank_id")
        if target and target not in bank_ids:
            errors.append(f"Bank {b['id']} references unknown merged_into_bank_id: {target}")

    net_ids = {n["id"] for n in nets_data.get("baselines", [])}
    pol_ids = {p["id"] for p in pols_data.get("policies", [])}
    for p in pols_data.get("policies", []):
        if p.get("bank_id") not in bank_ids:
            errors.append(f"Policy {p.get('id')} references unknown bank_id: {p.get('bank_id')}")

    cards = cards_data.get("cards", [])
    if len(cards) < 75:
        errors.append(f"Expected >= 75 cards, got {len(cards)}")
    if previous_card_count and previous_card_count > 0:
        drop_ratio = (previous_card_count - len(cards)) / previous_card_count
        if drop_ratio > 0.20:
            errors.append(f"Anti-shrinkage gate triggered: card count dropped {drop_ratio:.1%} ({previous_card_count} -> {len(cards)})")

    seen_card_ids = set()
    for c in cards:
        cid = c.get("id", "<missing>")
        if cid in seen_card_ids:
            errors.append(f"Duplicate card id: {cid}")
        seen_card_ids.add(cid)

        if c.get("bank_id") not in bank_ids:
            errors.append(f"Card {cid} unknown bank_id: {c.get('bank_id')}")
        if c.get("network") not in VALID_NETWORKS:
            errors.append(f"Card {cid} invalid network: {c.get('network')}")
        if c.get("card_type") not in VALID_CARD_TYPES:
            errors.append(f"Card {cid} invalid card_type: {c.get('card_type')}")
        if c.get("status") not in VALID_CARD_STATUS:
            errors.append(f"Card {cid} invalid status: {c.get('status')}")
        if c.get("inclusion_tag") not in VALID_INCLUSION_TAGS:
            errors.append(f"Card {cid} invalid inclusion_tag: {c.get('inclusion_tag')}")

        # Annual fee invariants
        fee = c.get("annual_fee", {})
        primary = fee.get("primary_twd")
        if not isinstance(primary, int) or not (0 <= primary <= 200000):
            errors.append(f"Card {cid} invalid annual_fee.primary_twd: {primary}")
        if fee.get("waivable") is False:
            if fee.get("waiver_rules") is not None:
                errors.append(f"Card {cid} waivable=false must have waiver_rules=null")
            if fee.get("min_spend_to_waive_twd") is not None:
                errors.append(f"Card {cid} waivable=false must have min_spend_to_waive_twd=null")

        # Cashback invariants
        cb = c.get("cashback", {})
        if cb.get("has_cashback") is False:
            if cb.get("domestic_rate_pct") is not None or cb.get("overseas_rate_pct") is not None:
                errors.append(f"Card {cid} has_cashback=false must have null domestic/overseas_rate_pct")
        else:
            for k in ("domestic_rate_pct", "overseas_rate_pct"):
                val = cb.get(k)
                if val is not None and not (0 <= float(val) <= 20):
                    errors.append(f"Card {cid} out-of-range cashback.{k}: {val}")

        # Effective period check
        ep = c.get("effective_period", {})
        if not _valid_period(ep):
            errors.append(f"Card {cid} invalid effective_period: {ep}")
        for benefit in ("transfer", "lounge"):
            offer = c.get(f"airport_{benefit}", {})
            baseline = offer.get("period", ep)
            if not _valid_period(baseline):
                errors.append(f"Card {cid} invalid airport_{benefit} period")
                continue
            periods = [(baseline["from"], baseline["to"])]
            for version in c.get("airport_versions", {}).get(benefit, []):
                period = version.get("period", {})
                if not _valid_period(period) or not version.get("source_url", "").startswith("https://"):
                    errors.append(f"Card {cid} invalid airport_{benefit} version")
                    continue
                periods.append((period["from"], period["to"]))
            periods.sort()
            if any(current[0] <= previous[1] for previous, current in zip(periods, periods[1:])):
                errors.append(f"Card {cid} overlapping airport_{benefit} intervals")

        # Foreign keys on transfer & lounge
        tr = c.get("airport_transfer", {})
        if tr.get("policy_ref") and tr["policy_ref"] not in pol_ids:
            errors.append(f"Card {cid} unknown transfer policy_ref: {tr['policy_ref']}")
        if tr.get("network_fallback_ref") and tr["network_fallback_ref"] not in net_ids:
            errors.append(f"Card {cid} unknown network_fallback_ref: {tr['network_fallback_ref']}")

        lg = c.get("airport_lounge", {})
        if lg.get("policy_ref") and lg["policy_ref"] not in pol_ids:
            errors.append(f"Card {cid} unknown lounge policy_ref: {lg['policy_ref']}")

    for ev in changelog_data.get("events", []):
        for bid in ev.get("bank_ids", []):
            if bid not in bank_ids:
                errors.append(f"Changelog {ev.get('id')} unknown bank_id: {bid}")

    if health_data.get("total_cards") != len(cards):
        errors.append(f"health.json total_cards ({health_data.get('total_cards')}) != cards.json ({len(cards)})")

    return errors


def main() -> int:
    errors = validate_all(DATA_DIR)
    if errors:
        print(f"VALIDATION FAILED ({len(errors)} errors):")
        for e in errors:
            print(f"  - {e}")
        return 1

    banks = _load("banks.json")["banks"]
    cards = _load("cards.json")["cards"]
    listed = sum(1 for b in banks if b["is_listed_37_bank"])
    indep = sum(1 for b in banks if not b["is_listed_37_bank"])
    non_waivable = sum(1 for c in cards if not c["annual_fee"]["waivable"])
    no_cb = sum(1 for c in cards if not c["cashback"]["has_cashback"])
    print(
        f"VALIDATION PASSED: {listed} listed banks + {indep} independent issuer, "
        f"{len(cards)} cards (waivable=false: {non_waivable}, has_cashback=false: {no_cb}), 0 errors."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
