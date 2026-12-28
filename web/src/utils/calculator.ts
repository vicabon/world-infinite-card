import type { CardRecord } from "../types";

export interface CalcInput {
  domesticSpendTwd: number;
  overseasSpendTwd: number;
  tripsPerYear: number; // round trips (each = 2 transfers + 2 lounge visits)
  ticketAmountTwd: number;
  transferUnitValueTwd: number;
  loungeUnitValueTwd: number;
  isFirstYear: boolean;
}

export interface CalcResult {
  card: CardRecord;
  effectiveFeeTwd: number;
  feeWaived: boolean;
  cashbackTwd: number;
  estimatedFreeTransfers: number;
  transferValueTwd: number;
  estimatedFreeLounges: number;
  loungeValueTwd: number;
  netValueTwd: number;
  note: string;
}

export function evaluateCardValue(card: CardRecord, input: CalcInput): CalcResult {
  const totalSpend = input.domesticSpendTwd + input.overseasSpendTwd;
  let effectiveFeeTwd = card.annual_fee.primary_twd;
  let feeWaived = false;
  let note = "";

  if (card.annual_fee.primary_twd === 0) {
    effectiveFeeTwd = 0;
    feeWaived = true;
    note = "持卡期間免年費";
  } else if (card.annual_fee.waivable) {
    if (input.isFirstYear && card.annual_fee.first_year_free) {
      effectiveFeeTwd = 0;
      feeWaived = true;
      note = "首年免年費";
    } else if (
      card.annual_fee.min_spend_to_waive_twd !== null &&
      totalSpend >= card.annual_fee.min_spend_to_waive_twd
    ) {
      effectiveFeeTwd = 0;
      feeWaived = true;
      note = "已達年消費免年費門檻";
    } else if (card.annual_fee.min_spend_to_waive_twd === null) {
      note = "須符合財管會員或點數折抵條件";
    } else {
      note = `距免年費差 NT$${Math.max(0, card.annual_fee.min_spend_to_waive_twd - totalSpend).toLocaleString()}`;
    }
  } else {
    note = "不可減免（剛性年費）";
  }

  let cashbackTwd = 0;
  if (card.cashback.has_cashback) {
    const domRate = card.cashback.domestic_rate_pct ?? 0;
    const ovsRate = card.cashback.overseas_rate_pct ?? 0;
    cashbackTwd = Math.round(
      (input.domesticSpendTwd * domRate) / 100 +
        (input.overseasSpendTwd * ovsRate) / 100
    );
  }

  const desiredTransfers = input.tripsPerYear * 2;
  const maxFreeTransfers = card.airport_transfer.has_free_offer
    ? card.airport_transfer.free_trips_per_year_max ?? 0
    : 0;
  const estimatedFreeTransfers = Math.min(desiredTransfers, maxFreeTransfers);
  const transferValueTwd = estimatedFreeTransfers * input.transferUnitValueTwd;

  const desiredLounges = input.tripsPerYear * 2;
  const maxFreeLounges = card.airport_lounge.has_free_offer
    ? card.airport_lounge.free_visits_per_year_max ?? 0
    : 0;
  const estimatedFreeLounges = Math.min(desiredLounges, maxFreeLounges);
  const loungeValueTwd = estimatedFreeLounges * input.loungeUnitValueTwd;

  const netValueTwd =
    cashbackTwd + transferValueTwd + loungeValueTwd - effectiveFeeTwd;

  return {
    card,
    effectiveFeeTwd,
    feeWaived,
    cashbackTwd,
    estimatedFreeTransfers,
    transferValueTwd,
    estimatedFreeLounges,
    loungeValueTwd,
    netValueTwd,
    note,
  };
}
