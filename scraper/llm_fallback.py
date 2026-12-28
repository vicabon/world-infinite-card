"""Free-tier Micro-Diff LLM fallback chain + Zero-API-Key IssueOps exporter.

Chain order (GitHub Models intentionally excluded; retired 2026-07-30):
  1. Google AI Studio Gemini Free Tier (GEMINI_API_KEY)
  2. Groq Free Tier (GROQ_API_KEY)
  3. OpenRouter :free models (OPENROUTER_API_KEY)
  4. Cloudflare Workers AI (CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN)
  5. Zero-API-Key IssueOps (writes scraper/out/pending_diff_issue.md)
"""
from __future__ import annotations

from dataclasses import dataclass
import json
import os
from pathlib import Path
import re
from typing import Any, Dict, List, Optional
import urllib.request

SYSTEM_PROMPT = (
    "你是台灣信用卡條文差異萃取器。僅根據提供的 Unified Diff 與舊 JSON 欄位，"
    "輸出嚴格 JSON Patch（不要任何多餘文字）。每個變更欄位必須附上 quote（原文精確片段）。"
    "若無免年費設定 waivable=false、waiver_rules=null；若無現金回饋設定 has_cashback=false、"
    "domestic_rate_pct=null、overseas_rate_pct=null。嚴禁編造任何原文未出現的數字。"
)


@dataclass
class LlmResult:
    provider: str
    patch: Optional[Dict[str, Any]]
    tokens_used: int
    issue_markdown_path: Optional[str] = None
    message: str = ""


def _post_json(url: str, headers: Dict[str, str], payload: Dict[str, Any], timeout: int = 30) -> Dict[str, Any]:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json", **headers}, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _extract_json_block(text: str) -> Dict[str, Any]:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.IGNORECASE | re.DOTALL).strip()
    return json.loads(cleaned)


def _call_gemini(prompt: str, api_key: str) -> tuple[Dict[str, Any], int]:
    model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash-lite")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    res = _post_json(url, {}, {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0, "responseMimeType": "application/json"},
    })
    text = res["candidates"][0]["content"]["parts"][0]["text"]
    usage = res.get("usageMetadata", {})
    tokens = int(usage.get("totalTokenCount", 0))
    return _extract_json_block(text), tokens


def _call_openai_compat(url: str, api_key: str, model: str, prompt: str) -> tuple[Dict[str, Any], int]:
    res = _post_json(url, {"Authorization": f"Bearer {api_key}"}, {
        "model": model,
        "temperature": 0,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ],
    })
    text = res["choices"][0]["message"]["content"]
    usage = res.get("usage", {})
    tokens = int(usage.get("total_tokens", 0))
    return _extract_json_block(text), tokens


def _call_cloudflare(account_id: str, token: str, prompt: str) -> tuple[Dict[str, Any], int]:
    model = os.environ.get("CF_AI_MODEL", "@cf/meta/llama-3.1-8b-instruct")
    url = f"https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/{model}"
    res = _post_json(url, {"Authorization": f"Bearer {token}"}, {
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ],
    })
    text = res["result"]["response"]
    # Estimate tokens conservatively when CF returns neuron metrics only
    est_tokens = max(1, (len(prompt) + len(text)) // 4)
    return _extract_json_block(text), est_tokens


def verify_provenance_quotes(patch: Dict[str, Any], source_text: str) -> tuple[bool, List[str]]:
    """Anti-hallucination gate: ensure every quoted snippet and numeric change exists in source_text."""
    errors: List[str] = []
    compact_src = re.sub(r"\s+", "", source_text)
    quotes = patch.get("quotes", {})
    if isinstance(quotes, dict):
        for field, quote in quotes.items():
            if not quote:
                continue
            compact_q = re.sub(r"\s+", "", str(quote))
            if compact_q and compact_q not in compact_src:
                errors.append(f"quote_not_found_in_source:{field}")

    # Verify extracted numeric values appear somewhere in the source text
    numeric_checks: List[tuple[str, Any]] = []
    fee = patch.get("annual_fee") or {}
    if isinstance(fee, dict):
        for k in ("primary_twd", "min_spend_to_waive_twd"):
            if fee.get(k) is not None:
                numeric_checks.append((f"annual_fee.{k}", fee[k]))
    cb = patch.get("cashback") or {}
    if isinstance(cb, dict):
        for k in ("domestic_rate_pct", "overseas_rate_pct"):
            if cb.get(k) is not None:
                numeric_checks.append((f"cashback.{k}", cb[k]))

    plain_src = compact_src.replace(",", "")
    for field, val in numeric_checks:
        sval = str(val).rstrip("0").rstrip(".") if isinstance(val, float) else str(val)
        # Allow 萬 shorthand (e.g., 360000 -> 36萬)
        wan_hit = isinstance(val, int) and val >= 10000 and val % 10000 == 0 and f"{val // 10000}萬" in plain_src
        if sval not in plain_src and not wan_hit:
            errors.append(f"number_not_found_in_source:{field}={val}")
    return len(errors) == 0, errors


def write_issueops_diff(out_dir: Path, bank_id: str, card_id: str, diff_text: str,
                        old_subset: Dict[str, Any]) -> str:
    """Zero-API-Key fallback: write a compact GitHub Issue markdown report."""
    out_dir.mkdir(parents=True, exist_ok=True)
    path = out_dir / "pending_diff_issue.md"
    section = (
        f"\n## `{bank_id}` / `{card_id}` 偵測到官網權益文字異動\n\n"
        f"### 精簡 Diff（0 Token 偵測）\n```diff\n{diff_text}\n```\n\n"
        f"### 目前 JSON 欄位（參考）\n```json\n{json.dumps(old_subset, ensure_ascii=False, indent=2)}\n```\n"
    )
    if path.exists():
        path.write_text(path.read_text(encoding="utf-8") + section, encoding="utf-8")
    else:
        header = "# 🔔 官網權益異動待確認（Zero-API-Key 模式）\n\n"
        header += "未設定免費 LLM API Key 或額度暫時用盡，系統已用 **0 Token** 完成異動偵測，請檢視以下精簡差異：\n"
        path.write_text(header + section, encoding="utf-8")
    return str(path)


def run_micro_diff_llm(
    bank_id: str,
    card_id: str,
    diff_text: str,
    old_subset: Dict[str, Any],
    source_text: str,
    out_dir: Path,
    allow_llm: bool = True,
) -> LlmResult:
    """Try configured free-tier LLM providers in priority order, else export IssueOps diff."""
    prompt = json.dumps({
        "bank_id": bank_id,
        "card_id": card_id,
        "current_json": old_subset,
        "unified_diff": diff_text,
    }, ensure_ascii=False)

    if allow_llm:
        attempts = []
        if os.environ.get("GEMINI_API_KEY"):
            attempts.append(("gemini", lambda: _call_gemini(prompt, os.environ["GEMINI_API_KEY"])))
        if os.environ.get("GROQ_API_KEY"):
            attempts.append(("groq", lambda: _call_openai_compat(
                "https://api.groq.com/openai/v1/chat/completions",
                os.environ["GROQ_API_KEY"],
                os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile"),
                prompt,
            )))
        if os.environ.get("OPENROUTER_API_KEY"):
            attempts.append(("openrouter", lambda: _call_openai_compat(
                "https://openrouter.ai/api/v1/chat/completions",
                os.environ["OPENROUTER_API_KEY"],
                os.environ.get("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct:free"),
                prompt,
            )))
        if os.environ.get("CLOUDFLARE_ACCOUNT_ID") and os.environ.get("CLOUDFLARE_API_TOKEN"):
            attempts.append(("cloudflare", lambda: _call_cloudflare(
                os.environ["CLOUDFLARE_ACCOUNT_ID"],
                os.environ["CLOUDFLARE_API_TOKEN"],
                prompt,
            )))

        last_err = ""
        for name, fn in attempts:
            try:
                patch, tokens = fn()
                ok, v_errors = verify_provenance_quotes(patch, source_text)
                if not ok:
                    last_err = f"{name} 反幻覺驗證未通過: {v_errors}"
                    continue
                return LlmResult(provider=name, patch=patch, tokens_used=tokens, message="OK")
            except Exception as exc:  # noqa: BLE001
                last_err = f"{name} 呼叫失敗: {exc}"
                continue

        msg = last_err or "未設定任何免費 LLM API Key，自動切換至 Zero-API-Key IssueOps 模式"
    else:
        msg = "deterministic_only 模式（強制 0 Token），輸出 IssueOps 精簡差異報告"

    issue_path = write_issueops_diff(out_dir, bank_id, card_id, diff_text, old_subset)
    return LlmResult(provider="zero_key_issueops", patch=None, tokens_used=0,
                     issue_markdown_path=issue_path, message=msg)
