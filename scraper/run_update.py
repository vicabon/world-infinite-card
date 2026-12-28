#!/usr/bin/env python3
"""Check official credit card terms and publish verified structured changes."""
from __future__ import annotations

import argparse
from datetime import datetime, timezone, timedelta
import json
import os
from pathlib import Path
import re
import sys
from typing import Any
from unicodedata import normalize

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scraper.diff_engine import (  # noqa: E402
    clean_html_to_markdown,
    compute_micro_diff,
    compute_section_hashes,
    detect_changed_sections,
    extract_four_sections,
)
from scraper.fetchers import ConditionalHttpFetcher, PdfTextFetcher, PlaywrightFetcher  # noqa: E402
from scraper.validator import validate_all  # noqa: E402

DATA_DIR = ROOT / "data"
REGISTRY_PATH = ROOT / "scraper" / "config" / "banks_registry.json"
OUT_DIR = ROOT / "scraper" / "out"
TW_TZ = timezone(timedelta(hours=8))
FUQI_URL = "https://www.tbb.com.tw/zh-tw/personal/cards/products/overview/visa-infinite-creditcard"


def load_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def save_json(path: Path, value: dict[str, Any]) -> None:
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def apply_verified_changes(
    url: str, text: str, cards: dict[str, Any], checked_at: str
) -> bool:
    """Only apply fields with a parser tied to the official product and wording."""
    if url != FUQI_URL or "福企無限卡" not in text or "一般消費回饋無上限" not in text:
        return False

    card = next(card for card in cards["cards"] if card["id"] == "tbb-fuqi-infinite")
    normalized = normalize("NFKC", text)
    # The standard product rate appears both in the summary and in the detailed terms.
    pattern = r"國內一般消費(享|回饋)\s*(\d+(?:\.\d+)?)\s*%[\s,]*(?:回饋)?\s*無(?:回饋)?上限"
    matches = re.findall(pattern, normalized)
    rates = {float(value) for _, value in matches}
    if len(rates) != 1 or {wording for wording, _ in matches} != {"享", "回饋"}:
        return False
    rate = rates.pop()
    cashback = card["cashback"]
    if not 0 < rate <= 20 or rate == cashback["domestic_rate_pct"]:
        return False

    summary = f"國內一般消費 {rate:g}% 無上限"
    cashback["domestic_rate_pct"] = rate
    cashback["domestic_summary"] = summary
    card["provenance"].update(
        last_checked_at=checked_at,
        last_changed_at=checked_at,
        source_quote=summary,
        extraction_method="official_product_rule",
    )
    return True


def run_pipeline(
    scope: str,
    bank_id: str | None = None,
    dry_run: bool = False,
    enable_playwright: bool = False,
) -> int:
    errors = validate_all(DATA_DIR)
    if errors:
        print("VALIDATION FAILED:", *errors, sep="\n")
        return 1
    if scope == "validate_only":
        print("資料驗證通過｜AI token 0")
        return 0

    checked_at = datetime.now(TW_TZ).isoformat(timespec="seconds")
    registry = load_json(REGISTRY_PATH)
    fingerprints = load_json(DATA_DIR / "fingerprints.json")
    health = load_json(DATA_DIR / "health.json")
    cards = load_json(DATA_DIR / "cards.json")
    urls_cache = fingerprints["urls"]
    http = ConditionalHttpFetcher(timeout=12)
    browser = PlaywrightFetcher(http_fallback=http)
    pdf = PdfTextFetcher()
    targets = registry["banks"]
    if scope == "single_bank":
        targets = [bank for bank in targets if bank["bank_id"] == bank_id]
    elif scope in ("all_tier_a", "discover_tier_b"):
        tier = "A" if scope == "all_tier_a" else "B"
        targets = [bank for bank in targets if bank["tier"] == tier]
    elif scope == "network_baselines":
        targets = registry["network_baselines"]
    if not targets:
        print(f"找不到銀行或來源 {bank_id or scope}")
        return 1

    rows = []
    review = []
    cards_changed = False
    cache_changed = False
    health_changed = False
    for item in targets:
        item_id = item.get("bank_id") or item["id"]
        statuses = []
        last_http = None
        for url in dict.fromkeys(item["urls"]):
            old = urls_cache.get(url, {})
            if enable_playwright and item.get("fetch_mode") == "playwright":
                result = browser.fetch(url, enabled=True)
            else:
                result = http.fetch(url, etag=old.get("etag"), last_modified=old.get("last_modified"))
            last_http = result.http_status
            if result.status == "not_modified":
                statuses.append("ok")
                continue
            if result.status != "ok":
                statuses.append(result.status)
                review.append(f"### {item_id} · {url}\n{result.message}")
                continue

            if "pdf" in result.content_type.lower() or url.lower().split("?")[0].endswith(".pdf"):
                try:
                    success, text = pdf.extract_text(result.raw_bytes)
                except (ValueError, RuntimeError) as exc:
                    success, text = False, str(exc)
            else:
                success, text = True, clean_html_to_markdown(result.content)
            if not success or len(text.strip()) < 160:
                statuses.append("blocked_manual_required")
                review.append(f"### {item_id} · {url}\n可辨識的條款文字不足，請檢查是否為圖檔、轉址或動態網頁。")
                continue

            sections = extract_four_sections(text)
            hashes = compute_section_hashes(sections)
            excerpts = {key: value[:1600] for key, value in sections.items()}
            cached = {
                "etag": result.etag,
                "last_modified": result.last_modified,
                "section_hashes": hashes,
                "section_texts": excerpts,
            }
            if cached != old:
                urls_cache[url] = cached
                cache_changed = True

            statuses.append("ok")
            changed = detect_changed_sections(old.get("section_hashes", {}), hashes)
            if item.get("tier") in ("B", "C"):
                cleaned = text
                for excluded in registry["false_positive_excludes"]:
                    cleaned = cleaned.replace(excluded, "")
                matches = set(re.findall(r"[^\s|，。]{0,12}(?:世界(?:商務|之極)?卡|無限卡|World Elite|Visa Infinite)", cleaned))
                if matches and changed:
                    names = "、".join(sorted(matches)[:8])
                    review.append(f"### {item_id} · {url}\n可能的卡別，請核對 {names}")

            if not changed:
                continue
            if apply_verified_changes(url, text, cards, checked_at):
                cards_changed = True

            diff = []
            for key in changed:
                before = old.get("section_texts", {}).get(key, "")
                delta = compute_micro_diff(before, excerpts[key], max_chars=800)
                if delta:
                    diff.append(f"#### {key}\n\n````diff\n{delta}\n````")
            if diff or (old and changed):
                review.append(f"### {item_id} · {url}\n" + ("\n\n".join(diff) or "比對區段有異動，請核對官網完整內容。"))

        status = "not_monitored" if not statuses else "ok"
        if any(value != "ok" for value in statuses):
            status = "partial" if "ok" in statuses else statuses[0]
        msg = (
            f"來源 {len(statuses)} 筆，讀取成功 {statuses.count('ok')} 筆"
            if statuses else "既有卡或移轉資料，請查承接行或人工核對"
        )
        rows.append(f"| {item_id} | {status} | {msg} |")
        bank_health = next((entry for entry in health["banks"] if entry["bank_id"] == item_id), None)
        if bank_health and (bank_health["status"], bank_health["message"]) != (status, msg):
            bank_health.update(
                status=status,
                message=msg,
                last_checked_at=checked_at,
                last_http_status=last_http,
                tokens_used=0,
            )
            health_changed = True

    report = "\n".join([
        f"### 官網查核 · {checked_at}", "",
        "AI token **0**", "",
        "| 銀行／來源 | 狀態 | 摘要 |",
        "| --- | --- | --- |",
        *rows,
    ])
    print(report)
    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as summary:
            summary.write(report + "\n")
    report_file = OUT_DIR / "official-source-review.md"
    if review:
        OUT_DIR.mkdir(parents=True, exist_ok=True)
        report_file.write_text(
            report + "\n\n" + "\n\n".join(review) + "\n", encoding="utf-8",
        )
    else:
        report_file.unlink(missing_ok=True)

    if not dry_run:
        if cards_changed:
            cards["generated_at"] = checked_at
            save_json(DATA_DIR / "cards.json", cards)
        if cache_changed:
            save_json(DATA_DIR / "fingerprints.json", fingerprints)
        if cards_changed or health_changed:
            health.update(last_sync_at=checked_at, tokens_used_last_run=0, tokens_used_month=0, llm_provider_used="none")
            save_json(DATA_DIR / "health.json", health)
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scope", default="validate_only", choices=[
        "all", "all_tier_a", "single_bank", "discover_tier_b", "network_baselines", "validate_only",
    ])
    parser.add_argument("--bank", default=None)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--enable-playwright", action="store_true")
    args = parser.parse_args()
    if args.scope == "single_bank" and not args.bank:
        parser.error("--bank is required when --scope single_bank")
    return run_pipeline(args.scope, args.bank, args.dry_run, args.enable_playwright)


if __name__ == "__main__":
    sys.exit(main())
