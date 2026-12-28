"""Deterministic zero-token regex parser for Taiwan top-tier credit card benefit texts."""
from __future__ import annotations

import re
from typing import Any, Dict, List, Tuple


def _parse_twd(raw: str) -> int:
    return int(raw.replace(",", "").strip())


def parse_benefit_sections(sections: Dict[str, str]) -> Tuple[Dict[str, Any], float, Dict[str, str]]:
    """Parse annual fee, cashback, airport transfer, and lounge text with 0 LLM tokens.

    Returns (patch_dict, confidence_score, verbatim_quotes).
    """
    patch: Dict[str, Any] = {}
    quotes: Dict[str, str] = {}
    hits = 0
    possible = 0

    # 1. Annual Fee
    fee_text = sections.get("annual_fee", "")
    if fee_text:
        possible += 1
        fee_patch: Dict[str, Any] = {}
        m_primary = re.search(r"正卡[^\d]{0,10}(?:NT\$|新臺幣|新台幣)?\s*([\d,]+)\s*元?", fee_text)
        if m_primary:
            fee_patch["primary_twd"] = _parse_twd(m_primary.group(1))
            quotes["annual_fee_primary"] = m_primary.group(0)
        m_supp = re.search(r"附卡[^\d]{0,8}(?:免年費|免費|(?:NT\$|新臺幣|新台幣)?\s*([\d,]+)\s*元?)", fee_text)
        if m_supp:
            fee_patch["supplementary_twd"] = 0 if ("免年費" in m_supp.group(0) or "免費" in m_supp.group(0)) else _parse_twd(m_supp.group(1))

        if any(k in fee_text for k in ("無免年費", "剛性年費", "不可減免", "不適用免年費", "須繳交全額年費")):
            fee_patch["waivable"] = False
            fee_patch["first_year_free"] = False
            fee_patch["waiver_rules"] = None
            fee_patch["min_spend_to_waive_twd"] = None
            quotes["annual_fee_waivable"] = next(
                (ln for ln in fee_text.splitlines() if any(k in ln for k in ("無免年費", "剛性年費", "不可減免", "不適用免年費", "須繳交全額年費"))),
                "",
            )
        elif any(k in fee_text for k in ("免年費", "折抵次年年費", "折抵年費")):
            fee_patch["waivable"] = True
            fee_patch["first_year_free"] = "首年免年費" in fee_text or "首年免" in fee_text
            m_wan = re.search(r"(?:滿|達)[^\d]{0,8}(?:NT\$)?\s*([\d,]+(?:\.\d+)?)\s*萬", fee_text)
            m_yuan = re.search(r"(?:滿|達)[^\d]{0,8}(?:NT\$|新臺幣|新台幣)?\s*([\d,]{5,})\s*元?", fee_text)
            if m_wan:
                fee_patch["min_spend_to_waive_twd"] = int(float(m_wan.group(1).replace(",", "")) * 10000)
            elif m_yuan:
                fee_patch["min_spend_to_waive_twd"] = _parse_twd(m_yuan.group(1))
            quotes["annual_fee_waivable"] = next((ln for ln in fee_text.splitlines() if "免年費" in ln or "折抵" in ln), "")

        if fee_patch:
            patch["annual_fee"] = fee_patch
            hits += 1

    # 2. Cashback
    cb_text = sections.get("cashback", "")
    if cb_text:
        possible += 1
        cb_patch: Dict[str, Any] = {}
        has_no_cb = any(k in cb_text for k in ("無現金回饋", "不適用現金回饋", "採哩程", "改採紅利", "改採旅遊積分"))
        m_dom = re.search(r"國內[^%\n]{0,18}?(\d+(?:\.\d+)?)\s*%", cb_text)
        m_ovs = re.search(r"(?:國外|海外|外幣)[^%\n]{0,18}?(\d+(?:\.\d+)?)\s*%", cb_text)
        if has_no_cb and not (m_dom or m_ovs):
            cb_patch["has_cashback"] = False
            cb_patch["domestic_rate_pct"] = None
            cb_patch["overseas_rate_pct"] = None
            quotes["cashback"] = next(
                (ln for ln in cb_text.splitlines() if any(k in ln for k in ("無現金回饋", "哩程", "紅利", "積分"))),
                "",
            )
        elif m_dom or m_ovs:
            cb_patch["has_cashback"] = True
            if m_dom:
                cb_patch["domestic_rate_pct"] = float(m_dom.group(1))
                quotes["cashback_domestic"] = m_dom.group(0)
            if m_ovs:
                cb_patch["overseas_rate_pct"] = float(m_ovs.group(1))
                quotes["cashback_overseas"] = m_ovs.group(0)
        if cb_patch:
            patch["cashback"] = cb_patch
            hits += 1

    # 3. Airport Transfer
    tr_text = sections.get("airport_transfer", "")
    if tr_text:
        possible += 1
        tr_patch: Dict[str, Any] = {}
        if any(k in tr_text for k in ("無免費機場接送", "無免費次數", "無銀行免費次數")):
            tr_patch["has_free_offer"] = False
            tr_patch["free_trips_per_year_max"] = 0
        else:
            m_trips = re.search(r"(?:最高|免費|享|最多)[^\d\n]{0,8}(\d+)\s*(?:次|趟)", tr_text)
            if m_trips:
                tr_patch["has_free_offer"] = True
                tr_patch["free_trips_per_year_max"] = int(m_trips.group(1))
                quotes["airport_transfer_free"] = m_trips.group(0)
        m_paid = re.search(r"(?:自費|優惠價|收取|扣款|處理費)[^\d\n]{0,12}(?:NT\$)?\s*([\d,]{3,5})\s*元?", tr_text)
        if m_paid:
            tr_patch["paid_fee_min_twd"] = _parse_twd(m_paid.group(1))
            quotes["airport_transfer_paid"] = m_paid.group(0)
        if tr_patch:
            patch["airport_transfer"] = tr_patch
            hits += 1

    # 4. Airport Lounge
    lg_text = sections.get("airport_lounge", "")
    if lg_text:
        possible += 1
        lg_patch: Dict[str, Any] = {}
        systems: List[str] = []
        for label, patterns in (
            ("U.First", ("U.First", "U.FIRST")),
            ("Priority Pass", ("Priority Pass", "新貴通", "PP 卡", "PP卡")),
            ("環亞貴賓室", ("環亞", "Plaza Premium")),
            ("東方宇逸", ("東方宇逸",)),
            ("LoungeKey", ("LoungeKey",)),
            ("龍騰出行", ("龍騰",)),
        ):
            if any(p in lg_text for p in patterns):
                systems.append(label)
        if systems:
            lg_patch["lounge_systems"] = systems
        if any(k in lg_text for k in ("不限次", "無限次")):
            lg_patch["has_free_offer"] = True
            lg_patch["free_visits_per_year_max"] = 999
        else:
            m_vis = re.search(r"(?:最高|免費|上限|享)[^\d\n]{0,8}(\d+)\s*(?:次|人次)", lg_text)
            if m_vis:
                lg_patch["has_free_offer"] = True
                lg_patch["free_visits_per_year_max"] = int(m_vis.group(1))
        m_fee = re.search(r"(?:超次|攜伴|自費|每人每次)[^\d\n]{0,16}(?:NT\$)?\s*([\d,]{3,4})\s*(?:元|／|/)", lg_text)
        if m_fee:
            fee_val = _parse_twd(m_fee.group(1))
            lg_patch["paid_fee_domestic_twd"] = fee_val
            quotes["airport_lounge_paid"] = m_fee.group(0)
        if lg_patch:
            patch["airport_lounge"] = lg_patch
            hits += 1

    confidence = round(hits / possible, 2) if possible > 0 else 0.0
    return patch, confidence, quotes
