#!/usr/bin/env python3
"""Layer 0-5 zero-token-first update orchestrator for WorldInfinityCard."""
from __future__ import annotations

import argparse
from datetime import datetime, timezone, timedelta
import json
import os
from pathlib import Path
import re
import sys
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scraper.deterministic_parser import parse_benefit_sections  # noqa: E402
from scraper.diff_engine import (  # noqa: E402
    clean_html_to_markdown,
    compute_micro_diff,
    compute_section_hashes,
    detect_changed_sections,
    extract_four_sections,
)
from scraper.fetchers import ConditionalHttpFetcher, PdfTextFetcher, PlaywrightFetcher  # noqa: E402
from scraper.llm_fallback import run_micro_diff_llm  # noqa: E402
from scraper.validator import validate_all  # noqa: E402

DATA_DIR = ROOT / "data"
REGISTRY_PATH = ROOT / "scraper" / "config" / "banks_registry.json"
OUT_DIR = ROOT / "scraper" / "out"
TW_TZ = timezone(timedelta(hours=8))


def _now_iso() -> str:
    return datetime.now(TW_TZ).isoformat(timespec="seconds")


def _load_json(path: Path) -> Dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def _save_json(path: Path, data: Dict[str, Any]) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def _write_step_summary(markdown: str) -> None:
    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as f:
            f.write(markdown + "\n")


def run_pipeline(
    scope: str,
    bank_id: str | None = None,
    llm_mode: str = "auto_free",
    dry_run: bool = False,
    enable_playwright: bool = False,
) -> int:
    start_ts = _now_iso()
    if scope == "validate_only":
        errors = validate_all(DATA_DIR)
        if errors:
            print("VALIDATION FAILED:", errors)
            return 1
        print(f"[{start_ts}] validate_only passed | tokens_used: 0")
        _write_step_summary(f"### WorldInfinityCard 驗證結果\n- 模式：`validate_only`\n- 狀態：PASS\n- 耗用 Token：`0`")
        return 0

    registry = _load_json(REGISTRY_PATH)
    fingerprints = _load_json(DATA_DIR / "fingerprints.json")
    health = _load_json(DATA_DIR / "health.json")
    cards_doc = _load_json(DATA_DIR / "cards.json")
    fp_urls: Dict[str, Any] = fingerprints.setdefault("urls", {})

    http_fetcher = ConditionalHttpFetcher()
    spa_fetcher = PlaywrightFetcher(http_fallback=http_fetcher)
    pdf_fetcher = PdfTextFetcher()

    targets: List[Dict[str, Any]] = []
    for entry in registry["banks"]:
        if scope == "single_bank" and entry["bank_id"] != bank_id:
            continue
        if scope == "all_tier_a" and entry["tier"] != "A":
            continue
        if scope == "discover_tier_b" and entry["tier"] != "B":
            continue
        if scope == "network_baselines":
            continue
        targets.append(entry)

    if scope == "network_baselines":
        targets = registry.get("network_baselines", [])

    total_tokens = 0
    providers_used: set[str] = set()
    summary_rows: List[str] = []
    discoveries: List[Dict[str, Any]] = []
    changed_count = 0

    for item in targets:
        item_id = item.get("bank_id") or item.get("id")
        urls = item.get("urls", [])
        mode = item.get("fetch_mode", "http")
        item_tokens = 0
        item_status = "ok"
        item_msg = "未變動 (0 Token)"
        last_http = None

        for url in urls:
            prev = fp_urls.get(url, {})
            if mode == "playwright":
                res = spa_fetcher.fetch(
                    url,
                    enabled=enable_playwright,
                    etag=None if llm_mode == "force_reparse" else prev.get("etag"),
                    last_modified=None if llm_mode == "force_reparse" else prev.get("last_modified"),
                )
            else:
                res = http_fetcher.fetch(
                    url,
                    etag=None if llm_mode == "force_reparse" else prev.get("etag"),
                    last_modified=None if llm_mode == "force_reparse" else prev.get("last_modified"),
                )
            last_http = res.http_status

            if res.status == "not_modified":
                continue
            if res.status == "blocked_manual_required":
                item_status = "blocked_manual_required"
                item_msg = res.message
                continue
            if res.status != "ok":
                item_status = "error"
                item_msg = res.message
                continue

            # Extract markdown text (PDF or HTML)
            if url.lower().split("?")[0].endswith(".pdf") or "pdf" in res.content_type.lower():
                ok_pdf, text_or_err = pdf_fetcher.extract_text(res.raw_bytes)
                if not ok_pdf:
                    item_status = "pdf_extractor_unavailable"
                    item_msg = text_or_err
                    continue
                md_text = text_or_err
            else:
                md_text = clean_html_to_markdown(res.content)

            # Tier B discovery mode: 0-token regex keyword scan excluding known false positives
            if scope == "discover_tier_b":
                excludes = registry.get("false_positive_excludes", [])
                filtered_text = md_text
                for ex in excludes:
                    filtered_text = filtered_text.replace(ex, "")
                hits = sorted(set(re.findall(r"[^\s|，。]{0,12}(?:世界卡|無限卡|World Elite|Visa Infinite)", filtered_text)))
                if hits:
                    discoveries.append({"bank_id": item_id, "url": url, "matches": hits[:10]})
                    item_msg = f"偵測到潛在關鍵字: {', '.join(hits[:3])}"
                else:
                    item_msg = "未發現新世界／無限卡（0 Token）"
                fp_urls[url] = {
                    "etag": res.etag,
                    "last_modified": res.last_modified,
                    "last_checked_at": start_ts,
                    "sha256": res.sha256,
                }
                continue

            # Layer 2: four-section hashing
            sections = extract_four_sections(md_text)
            new_hashes = compute_section_hashes(sections)
            old_hashes = prev.get("section_hashes", {})
            changed_secs = list(new_hashes.keys()) if llm_mode == "force_reparse" else detect_changed_sections(old_hashes, new_hashes)

            if not changed_secs and old_hashes:
                fp_urls[url] = {
                    **prev,
                    "etag": res.etag or prev.get("etag"),
                    "last_modified": res.last_modified or prev.get("last_modified"),
                    "last_checked_at": start_ts,
                }
                continue

            changed_count += 1
            # Layer 3: deterministic regex parser (0 Token)
            changed_subset = {s: sections[s] for s in changed_secs}
            patch, confidence, _quotes = parse_benefit_sections(changed_subset)
            if confidence >= 0.75 and patch:
                item_msg = f"規則式解析成功（信心度 {confidence}，0 Token），異動區段: {', '.join(changed_secs)}"
            else:
                # Layer 4: Micro-Diff LLM fallback OR Zero-API-Key IssueOps
                old_texts = prev.get("section_texts", {})
                diff_chunks = []
                for sec in changed_secs:
                    d = compute_micro_diff(old_texts.get(sec, ""), sections.get(sec, ""))
                    if d:
                        diff_chunks.append(f"### {sec}\n{d}")
                diff_payload = "\n\n".join(diff_chunks)[:2400]
                bank_cards_sample = [
                    {
                        "id": c["id"],
                        "card_name": c["card_name"],
                        "annual_fee": c["annual_fee"],
                        "cashback": c["cashback"],
                    }
                    for c in cards_doc["cards"]
                    if c["bank_id"] == item_id
                ][:3]
                llm_res = run_micro_diff_llm(
                    bank_id=item_id,
                    card_id=f"{item_id}-summary",
                    diff_text=diff_payload,
                    old_subset={"cards_sample": bank_cards_sample},
                    source_text=md_text,
                    out_dir=OUT_DIR,
                    allow_llm=(llm_mode != "deterministic_only"),
                )
                item_tokens += llm_res.tokens_used
                providers_used.add(llm_res.provider)
                item_msg = f"異動區段: {', '.join(changed_secs)} | 備援: {llm_res.provider} ({llm_res.tokens_used} tokens)"

            fp_urls[url] = {
                "etag": res.etag,
                "last_modified": res.last_modified,
                "sha256": res.sha256,
                "last_checked_at": start_ts,
                "section_hashes": new_hashes,
                "section_texts": {k: v[:1800] for k, v in sections.items()},
            }

        total_tokens += item_tokens
        summary_rows.append(f"| `{item_id}` | `{item_status}` | {last_http or '-'} | `{item_tokens}` | {item_msg} |")

        if not dry_run:
            for bh in health.get("banks", []):
                if bh["bank_id"] == item_id:
                    bh["last_checked_at"] = start_ts
                    bh["last_http_status"] = last_http
                    bh["tokens_used"] = bh.get("tokens_used", 0) + item_tokens
                    if item_status in ("blocked_manual_required", "error"):
                        bh["status"] = item_status
                    elif item_status == "ok":
                        bh["status"] = "ok"
                    bh["message"] = item_msg

    if not dry_run:
        health["last_sync_at"] = start_ts
        health["tokens_used_last_run"] = total_tokens
        health["tokens_used_month"] = health.get("tokens_used_month", 0) + total_tokens
        health["llm_provider_used"] = ", ".join(sorted(providers_used)) if providers_used else "none (zero-token)"
        errors = validate_all(DATA_DIR)
        if errors:
            print("ABORTING SAVE - validation errors:", errors)
            return 1
        _save_json(DATA_DIR / "fingerprints.json", fingerprints)
        _save_json(DATA_DIR / "health.json", health)

    if discoveries:
        OUT_DIR.mkdir(parents=True, exist_ok=True)
        (OUT_DIR / "tier_b_discoveries.json").write_text(
            json.dumps(discoveries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )

    report = "\n".join([
        f"### WorldInfinityCard 更新報表（`{scope}`）",
        f"- 執行時間：`{start_ts}`",
        f"- 乾跑模式：`{dry_run}`｜LLM 模式：`{llm_mode}`",
        f"- 異動來源數：`{changed_count}`｜總耗用 Token：**`{total_tokens}`**",
        f"- 使用之備援引擎：`{', '.join(sorted(providers_used)) if providers_used else 'none (zero-token)'}`",
        "",
        "| 銀行/來源 | 狀態 | HTTP | Token | 說明 |",
        "| :--- | :--- | :---: | :---: | :--- |",
        *summary_rows,
    ])
    print(report)
    _write_step_summary(report)
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="WorldInfinityCard zero-token-first update pipeline")
    parser.add_argument(
        "--scope",
        default="validate_only",
        choices=["all_tier_a", "single_bank", "discover_tier_b", "network_baselines", "validate_only"],
    )
    parser.add_argument("--bank", default=None, help="bank_id when --scope single_bank")
    parser.add_argument(
        "--llm-mode",
        default="auto_free",
        choices=["auto_free", "deterministic_only", "force_reparse"],
    )
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--enable-playwright", action="store_true")
    args = parser.parse_args()
    if args.scope == "single_bank" and not args.bank:
        parser.error("--bank is required when --scope single_bank")
    return run_pipeline(
        scope=args.scope,
        bank_id=args.bank,
        llm_mode=args.llm_mode,
        dry_run=args.dry_run,
        enable_playwright=args.enable_playwright,
    )


if __name__ == "__main__":
    sys.exit(main())
