"""Noise stripping, compact Markdown conversion, four-section hashing, and Micro-Diff."""
from __future__ import annotations

import difflib
import hashlib
from html.parser import HTMLParser
import re
from typing import Dict

SECTION_KEYWORDS: Dict[str, tuple[str, ...]] = {
    "annual_fee": ("年費", "免年費", "減免", "剛性", "正卡", "附卡", "續卡"),
    "cashback": ("現金回饋", "刷卡金", "國內", "國外", "海外", "外幣", "紅利", "哩程", "點數", "小樹點"),
    "airport_transfer": ("機場接送", "接機", "送機", "接或送", "單趟", "肯驛", "全鋒", "格上", "和運"),
    "airport_lounge": ("貴賓室", "U.First", "龍騰", "Priority Pass", "新貴通", "PP 卡", "環亞", "東方宇逸", "LoungeKey", "攜伴"),
}

NOISE_TAGS = {"script", "style", "noscript", "svg", "nav", "footer", "aside", "form", "iframe"}


class _StdlibHtmlToMarkdown(HTMLParser):
    """Lightweight stdlib HTML-to-Markdown converter preserving tables."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._skip_depth = 0
        self._lines: list[str] = []
        self._current: list[str] = []
        self._in_row = False
        self._row_cells: list[str] = []
        self._cell_buf: list[str] = []
        self._in_cell = False

    def _flush_line(self) -> None:
        text = re.sub(r"[ \t]+", " ", "".join(self._current)).strip()
        if text:
            self._lines.append(text)
        self._current = []

    def handle_starttag(self, tag: str, attrs) -> None:
        t = tag.lower()
        if t in NOISE_TAGS:
            self._skip_depth += 1
            return
        if self._skip_depth > 0:
            return
        if t in ("h1", "h2", "h3", "h4"):
            self._flush_line()
            self._current.append("## ")
        elif t in ("p", "div", "section", "article", "li", "br", "hr"):
            self._flush_line()
        elif t == "tr":
            self._flush_line()
            self._in_row = True
            self._row_cells = []
        elif t in ("td", "th") and self._in_row:
            self._in_cell = True
            self._cell_buf = []

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t in NOISE_TAGS:
            if self._skip_depth > 0:
                self._skip_depth -= 1
            return
        if self._skip_depth > 0:
            return
        if t in ("td", "th") and self._in_cell:
            cell = re.sub(r"\s+", " ", "".join(self._cell_buf)).strip()
            self._row_cells.append(cell)
            self._in_cell = False
        elif t == "tr" and self._in_row:
            if any(self._row_cells):
                self._lines.append("| " + " | ".join(self._row_cells) + " |")
            self._in_row = False
            self._row_cells = []
        elif t in ("h1", "h2", "h3", "h4", "p", "div", "section", "article", "li"):
            self._flush_line()

    def handle_data(self, data: str) -> None:
        if self._skip_depth > 0:
            return
        if self._in_cell:
            self._cell_buf.append(data)
        else:
            self._current.append(data)

    def get_markdown(self) -> str:
        self._flush_line()
        return "\n".join(self._lines)


def clean_html_to_markdown(html: str) -> str:
    """Convert raw HTML to compact noise-stripped Markdown (uses bs4 if available)."""
    try:
        from bs4 import BeautifulSoup  # type: ignore[import-not-found]
    except ImportError:
        parser = _StdlibHtmlToMarkdown()
        parser.feed(html)
        return _normalize_noise(parser.get_markdown())

    soup = BeautifulSoup(html, "html.parser")
    for tag in soup.find_all(list(NOISE_TAGS)):
        tag.decompose()
    lines: list[str] = []
    for table in soup.find_all("table"):
        rows_md: list[str] = []
        for tr in table.find_all("tr"):
            cells = [re.sub(r"\s+", " ", c.get_text(" ", strip=True)) for c in tr.find_all(["th", "td"])]
            if any(cells):
                rows_md.append("| " + " | ".join(cells) + " |")
        table.replace_with(soup.new_string("\n" + "\n".join(rows_md) + "\n"))
    text = soup.get_text("\n")
    for line in text.splitlines():
        cleaned = re.sub(r"[ \t]+", " ", line).strip()
        if cleaned:
            lines.append(cleaned)
    return _normalize_noise("\n".join(lines))


def _normalize_noise(text: str) -> str:
    # Remove dynamic timestamps, CSRF-like hex blobs, and boilerplate blank runs
    text = re.sub(r"\b20\d{2}[-/]\d{2}[-/]\d{2}[ T]\d{2}:\d{2}(?::\d{2})?\b", "", text)
    text = re.sub(r"\b[0-9a-f]{32,}\b", "", text, flags=re.IGNORECASE)
    text = re.sub(r"[ \t]+", " ", text)
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    return "\n".join(lines)


def extract_four_sections(markdown_text: str) -> Dict[str, str]:
    """Slice cleaned text into the four tracked benefit sections."""
    lines = [ln.strip() for ln in markdown_text.splitlines() if ln.strip()]
    buckets: Dict[str, list[str]] = {k: [] for k in SECTION_KEYWORDS}
    for line in lines:
        for sec, keywords in SECTION_KEYWORDS.items():
            if any(kw in line for kw in keywords):
                buckets[sec].append(line)
    return {sec: "\n".join(items) for sec, items in buckets.items()}


def compute_section_hashes(sections: Dict[str, str]) -> Dict[str, str]:
    """Compute SHA-256 digest per benefit section."""
    return {
        sec: hashlib.sha256(content.encode("utf-8")).hexdigest()
        for sec, content in sections.items()
    }


def detect_changed_sections(old_hashes: Dict[str, str], new_hashes: Dict[str, str]) -> list[str]:
    """Return only section names whose SHA-256 hash actually changed."""
    return [sec for sec, digest in new_hashes.items() if old_hashes.get(sec) != digest]


def compute_micro_diff(old_text: str, new_text: str, max_chars: int = 2400) -> str:
    """Return a compact unified diff capped at max_chars to minimize LLM tokens."""
    diff = list(
        difflib.unified_diff(
            old_text.splitlines(),
            new_text.splitlines(),
            fromfile="previous",
            tofile="current",
            n=1,
            lineterm="",
        )
    )
    if not diff:
        return ""
    joined = "\n".join(diff)
    if len(joined) > max_chars:
        return joined[:max_chars] + "\n... [diff truncated to conserve tokens]"
    return joined
