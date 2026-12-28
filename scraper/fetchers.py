"""Conditional HTTP, optional Playwright SPA, and optional PDF text fetchers.

Compliance rule: NEVER bypass CAPTCHAs, WAFs, or access controls.
When encountering HTTP 403/429 or challenge pages, return status='blocked_manual_required'.
"""
from __future__ import annotations

from dataclasses import dataclass
import hashlib
import time
from typing import Optional
import urllib.error
import urllib.request

DEFAULT_UA = (
    "WorldInfinityCardMonitor/1.0 "
    "(+https://github.com/vicabon/world-infinite-card; polite periodic public-terms checker)"
)

BLOCK_MARKERS = (
    "cf-turnstile",
    "g-recaptcha",
    "hcaptcha",
    "verify you are human",
    "attention required! | cloudflare",
    "access denied",
    "the requested url was rejected",
    "robot check",
    "請完成驗證",
    "機器人驗證",
)


@dataclass
class FetchResult:
    url: str
    status: str  # ok | not_modified | blocked_manual_required | pdf_extractor_unavailable | error
    http_status: Optional[int] = None
    content: str = ""
    raw_bytes: bytes = b""
    etag: Optional[str] = None
    last_modified: Optional[str] = None
    content_type: str = ""
    sha256: Optional[str] = None
    message: str = ""


def _is_challenge_page(text: str) -> bool:
    sample = text[:8000].lower()
    return any(marker in sample for marker in BLOCK_MARKERS)


class ConditionalHttpFetcher:
    """Polite conditional HTTP fetcher supporting ETag and Last-Modified."""

    def __init__(self, timeout: int = 20, min_delay_sec: float = 1.2, user_agent: str = DEFAULT_UA):
        self.timeout = timeout
        self.min_delay_sec = min_delay_sec
        self.user_agent = user_agent
        self._last_request_ts = 0.0

    def _throttle(self) -> None:
        elapsed = time.monotonic() - self._last_request_ts
        if elapsed < self.min_delay_sec:
            time.sleep(self.min_delay_sec - elapsed)
        self._last_request_ts = time.monotonic()

    def fetch(self, url: str, etag: Optional[str] = None, last_modified: Optional[str] = None) -> FetchResult:
        self._throttle()
        headers = {
            "User-Agent": self.user_agent,
            "Accept": "text/html,application/xhtml+xml,application/pdf,*/*;q=0.8",
            "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.6",
        }
        if etag:
            headers["If-None-Match"] = etag
        if last_modified:
            headers["If-Modified-Since"] = last_modified

        req = urllib.request.Request(url, headers=headers, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                raw = resp.read()
                ctype = resp.headers.get("Content-Type", "")
                new_etag = resp.headers.get("ETag")
                new_lm = resp.headers.get("Last-Modified")
                digest = hashlib.sha256(raw).hexdigest()

                if "pdf" in ctype.lower() or url.lower().split("?")[0].endswith(".pdf"):
                    return FetchResult(
                        url=url,
                        status="ok",
                        http_status=resp.status,
                        raw_bytes=raw,
                        etag=new_etag,
                        last_modified=new_lm,
                        content_type=ctype,
                        sha256=digest,
                    )

                text = _decode_bytes(raw, ctype)
                if _is_challenge_page(text):
                    return FetchResult(
                        url=url,
                        status="blocked_manual_required",
                        http_status=resp.status,
                        etag=new_etag,
                        last_modified=new_lm,
                        content_type=ctype,
                        message="偵測到反爬蟲或人機驗證頁面，依合規原則中止並標記人工確認。",
                    )

                return FetchResult(
                    url=url,
                    status="ok",
                    http_status=resp.status,
                    content=text,
                    raw_bytes=raw,
                    etag=new_etag,
                    last_modified=new_lm,
                    content_type=ctype,
                    sha256=digest,
                )
        except urllib.error.HTTPError as exc:
            if exc.code == 304:
                return FetchResult(
                    url=url,
                    status="not_modified",
                    http_status=304,
                    etag=etag,
                    last_modified=last_modified,
                    message="HTTP 304 Not Modified（0 Token 跳過）",
                )
            if exc.code in (403, 429):
                return FetchResult(
                    url=url,
                    status="blocked_manual_required",
                    http_status=exc.code,
                    message=f"HTTP {exc.code} 存取受限，依合規原則不繞過，標記待人工或本地更新。",
                )
            return FetchResult(
                url=url,
                status="error",
                http_status=exc.code,
                message=f"HTTP {exc.code}: {exc.reason}",
            )
        except Exception as exc:  # noqa: BLE001
            return FetchResult(url=url, status="error", message=str(exc))


def _decode_bytes(raw: bytes, content_type: str) -> str:
    ct = content_type.lower()
    if "big5" in ct:
        return raw.decode("big5", errors="replace")
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("utf-8", errors="replace")


class PdfTextFetcher:
    """Optional PyMuPDF extractor; degrades gracefully if PyMuPDF is not installed."""

    def extract_text(self, pdf_bytes: bytes) -> tuple[bool, str]:
        try:
            import fitz  # type: ignore[import-not-found]
        except ImportError:
            return False, "pdf_extractor_unavailable: 未安裝 pymupdf (fitz)"

        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        try:
            pages = [page.get_text("text") for page in doc]
            return True, "\n\n".join(pages)
        finally:
            doc.close()


class PlaywrightFetcher:
    """Optional headless browser fetcher for SPA sites; falls back to HTTP when unavailable."""

    def __init__(self, http_fallback: Optional[ConditionalHttpFetcher] = None):
        self.http_fallback = http_fallback or ConditionalHttpFetcher()

    def fetch(self, url: str, enabled: bool = False, etag: Optional[str] = None,
              last_modified: Optional[str] = None) -> FetchResult:
        if not enabled:
            return self.http_fallback.fetch(url, etag=etag, last_modified=last_modified)
        try:
            from playwright.sync_api import sync_playwright  # type: ignore[import-not-found]
        except ImportError:
            return self.http_fallback.fetch(url, etag=etag, last_modified=last_modified)

        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                page = browser.new_page(user_agent=DEFAULT_UA)
                resp = page.goto(url, wait_until="networkidle", timeout=30000)
                status = resp.status if resp else None
                if status in (403, 429):
                    browser.close()
                    return FetchResult(
                        url=url,
                        status="blocked_manual_required",
                        http_status=status,
                        message=f"SPA HTTP {status} 受限，不繞過。",
                    )
                html = page.content()
                browser.close()
            if _is_challenge_page(html):
                return FetchResult(
                    url=url,
                    status="blocked_manual_required",
                    http_status=status,
                    message="偵測到 SPA 人機驗證頁，依合規原則中止。",
                )
            digest = hashlib.sha256(html.encode("utf-8")).hexdigest()
            return FetchResult(
                url=url,
                status="ok",
                http_status=status,
                content=html,
                content_type="text/html; charset=utf-8",
                sha256=digest,
            )
        except Exception as exc:  # noqa: BLE001
            return FetchResult(url=url, status="error", message=f"Playwright 抓取失敗: {exc}")
