"""Unit tests for the zero-token-first WorldInfinityCard update pipeline."""
from __future__ import annotations

from copy import deepcopy
from pathlib import Path
import tempfile
import unittest

from scraper.deterministic_parser import parse_benefit_sections
from scraper.diff_engine import (
    clean_html_to_markdown,
    compute_micro_diff,
    compute_section_hashes,
    detect_changed_sections,
    extract_four_sections,
)
from scraper.llm_fallback import run_micro_diff_llm, verify_provenance_quotes
from scraper.run_update import FUQI_URL, apply_verified_changes, load_json
from scraper.validator import DATA_DIR, validate_all


class TestDataIntegrity(unittest.TestCase):
    def test_real_dataset_passes_validation(self) -> None:
        errors = validate_all(DATA_DIR)
        self.assertEqual(errors, [], f"Dataset validation errors: {errors}")

    def test_anti_shrinkage_gate_triggers(self) -> None:
        errors = validate_all(DATA_DIR, previous_card_count=500)
        self.assertTrue(any("Anti-shrinkage gate" in e for e in errors))


class TestProductScopedUpdate(unittest.TestCase):
    def test_base_rate_changes_only_when_official_summary_and_details_agree(self) -> None:
        cards = load_json(DATA_DIR / "cards.json")
        original = deepcopy(cards)
        current = next(card for card in cards["cards"] if card["id"] == "tbb-fuqi-infinite")
        proposed = current["cashback"]["domestic_rate_pct"] + 0.1
        header = "福企無限卡 一般消費回饋無上限"
        summary = f"國內一般消費享{proposed:g}％回饋無上限"
        details = f"國內一般消費回饋 {proposed:g}% ，無回饋上限"
        checked_at = "2027-01-05T12:00:00+08:00"

        self.assertFalse(apply_verified_changes(FUQI_URL, f"{header} {summary}", cards, checked_at))
        self.assertFalse(apply_verified_changes(
            FUQI_URL, f"{header} {summary} 國內一般消費回饋 19%，無回饋上限", cards, checked_at,
        ))
        self.assertEqual(cards, original)
        self.assertTrue(apply_verified_changes(FUQI_URL, f"{header} {summary} {details}", cards, checked_at))
        self.assertAlmostEqual(current["cashback"]["domestic_rate_pct"], proposed)
        self.assertEqual(current["cashback"]["domestic_summary"], f"國內一般消費 {proposed:g}% 無上限")
        changed = [left["id"] for left, right in zip(cards["cards"], original["cards"]) if left != right]
        self.assertEqual(changed, ["tbb-fuqi-infinite"])


class TestDiffEngine(unittest.TestCase):
    def test_html_noise_stripping_and_table(self) -> None:
        html = """
        <html><head><style>.a{color:red}</style><script>alert(1)</script></head>
        <body>
          <nav>選單</nav>
          <div class="card">
            <h2>年費標準</h2>
            <p>更新時間 2026-12-28 12:30:00</p>
            <table><tr><th>卡別</th><th>正卡年費</th></tr><tr><td>世界卡</td><td>NT$10,000</td></tr></table>
          </div>
          <footer>版權所有</footer>
        </body></html>
        """
        md = clean_html_to_markdown(html)
        self.assertNotIn("alert(1)", md)
        self.assertNotIn("選單", md)
        self.assertNotIn("版權所有", md)
        self.assertNotIn("2026-12-28 12:30:00", md)
        self.assertIn("| 世界卡 | NT$10,000 |", md)

    def test_unchanged_sections_zero_diff(self) -> None:
        text = "正卡 NT$10,000 首年免年費\n國內一般消費 1% 現金回饋\n機場接送最高 4 次\nU.First 貴賓室最高 6 次"
        h1 = compute_section_hashes(extract_four_sections(text))
        h2 = compute_section_hashes(extract_four_sections(text))
        self.assertEqual(detect_changed_sections(h1, h2), [])

    def test_single_section_change_isolated(self) -> None:
        old = "正卡 NT$10,000 首年免年費\n國內現金回饋 1%\n機場接送最高 4 次\nU.First 貴賓室最高 6 次，超次 NT$850/次"
        new = "正卡 NT$10,000 首年免年費\n國內現金回饋 1%\n機場接送最高 4 次\nU.First 貴賓室最高 8 次，超次 NT$900/次"
        sec_old = extract_four_sections(old)
        sec_new = extract_four_sections(new)
        changed = detect_changed_sections(compute_section_hashes(sec_old), compute_section_hashes(sec_new))
        self.assertEqual(changed, ["airport_lounge"])
        diff = compute_micro_diff(sec_old["airport_lounge"], sec_new["airport_lounge"])
        self.assertIn("-U.First 貴賓室最高 6 次", diff)
        self.assertIn("+U.First 貴賓室最高 8 次", diff)


class TestDeterministicParser(unittest.TestCase):
    def test_waivable_cashback_card(self) -> None:
        sections = {
            "annual_fee": "正卡 NT$10,000，附卡免年費；首年免年費，次年起年消費滿 NT$20 萬免年費",
            "cashback": "國內一般消費 1% 無上限，國外一般消費 2.5% 無上限",
            "airport_transfer": "每年最高 6 次免費機場接送，自費優惠價 NT$475 起",
            "airport_lounge": "Priority Pass 每年最高 8 次，超次或攜伴 NT$900／人次",
        }
        patch, conf, quotes = parse_benefit_sections(sections)
        self.assertEqual(conf, 1.0)
        self.assertEqual(patch["annual_fee"]["primary_twd"], 10000)
        self.assertTrue(patch["annual_fee"]["waivable"])
        self.assertEqual(patch["annual_fee"]["min_spend_to_waive_twd"], 200000)
        self.assertEqual(patch["cashback"]["domestic_rate_pct"], 1.0)
        self.assertEqual(patch["cashback"]["overseas_rate_pct"], 2.5)
        self.assertEqual(patch["airport_transfer"]["free_trips_per_year_max"], 6)
        self.assertEqual(patch["airport_lounge"]["paid_fee_domestic_twd"], 900)
        self.assertIn("annual_fee_primary", quotes)

    def test_non_waivable_miles_card(self) -> None:
        sections = {
            "annual_fee": "正卡 NT$8,000，附卡免年費；無免年費機制（剛性年費）",
            "cashback": "無現金回饋，改採旅遊積分累積哩程",
            "airport_transfer": "每年無免費機場接送",
            "airport_lounge": "U.First 不限次免費，攜伴 NT$850/人次",
        }
        patch, conf, _ = parse_benefit_sections(sections)
        self.assertGreaterEqual(conf, 0.75)
        self.assertFalse(patch["annual_fee"]["waivable"])
        self.assertIsNone(patch["annual_fee"]["waiver_rules"])
        self.assertFalse(patch["cashback"]["has_cashback"])
        self.assertIsNone(patch["cashback"]["domestic_rate_pct"])
        self.assertFalse(patch["airport_transfer"]["has_free_offer"])
        self.assertEqual(patch["airport_lounge"]["free_visits_per_year_max"], 999)


class TestAntiHallucinationAndZeroKey(unittest.TestCase):
    def test_provenance_rejects_fabricated_numbers(self) -> None:
        src = "正卡年費 NT$10,000，次年起消費滿 30 萬免年費，國內現金回饋 1%"
        good_patch = {
            "annual_fee": {"primary_twd": 10000, "min_spend_to_waive_twd": 300000},
            "cashback": {"domestic_rate_pct": 1.0},
            "quotes": {"annual_fee": "正卡年費 NT$10,000"},
        }
        ok, errs = verify_provenance_quotes(good_patch, src)
        self.assertTrue(ok, errs)

        bad_patch = {
            "annual_fee": {"primary_twd": 12000},
            "cashback": {"domestic_rate_pct": 3.5},
            "quotes": {"annual_fee": "正卡年費 NT$12,000"},
        }
        ok, errs = verify_provenance_quotes(bad_patch, src)
        self.assertFalse(ok)
        self.assertGreaterEqual(len(errs), 2)

    def test_zero_key_issueops_fallback(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            res = run_micro_diff_llm(
                bank_id="esun",
                card_id="esun-world",
                diff_text="-超次 NT$850\n+超次 NT$900",
                old_subset={"paid_fee_domestic_twd": 850},
                source_text="超次 NT$900",
                out_dir=Path(tmp),
                allow_llm=False,
            )
            self.assertEqual(res.provider, "zero_key_issueops")
            self.assertEqual(res.tokens_used, 0)
            self.assertIsNotNone(res.issue_markdown_path)
            content = Path(res.issue_markdown_path).read_text(encoding="utf-8")
            self.assertIn("esun-world", content)
            self.assertIn("+超次 NT$900", content)


if __name__ == "__main__":
    unittest.main()
