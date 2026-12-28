import type { AirportOffer, AirportVersion, CardRecord } from "../types";

export function taipeiDate(): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((value) => value.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function selectOffer<T extends AirportOffer>(
  offer: T,
  versions: AirportVersion<T>[] | undefined,
  fallback: { from: string; to: string },
  date: string,
): T {
  const version = versions?.find(({ period }) => period.from <= date && date <= period.to);
  const period = version?.period ?? offer.period ?? fallback;
  if (period.from <= date && date <= period.to) {
    return { ...offer, ...version?.details, period, source_url: version?.source_url ?? offer.source_url };
  }
  const label = "此日期尚無已核對條款";
  return {
    ...offer,
    period,
    unavailable_on_date: true,
    policy_ref: null,
    has_free_offer: false,
    free_trips_per_year_max: null,
    free_visits_per_year_max: null,
    free_trips_display: label,
    free_visits_display: label,
    eligibility_rules: label,
    activity_details: `目前收錄的條款期間為 ${period.from} 至 ${period.to}。`,
    paid_fee_summary: label,
    paid_fee_min_twd: null,
    paid_fee_domestic_twd: null,
    paid_fee_overseas_twd: null,
    paid_fee_companion_twd: null,
    companion_free_count: 0,
    surcharges_summary: null,
    network_fallback_ref: null,
    points_redemption_note: null,
    lounge_systems: [],
  };
}

export function cardForAirportDate(card: CardRecord, date: string): CardRecord {
  return {
    ...card,
    airport_transfer: selectOffer(card.airport_transfer, card.airport_versions?.transfer, card.effective_period, date),
    airport_lounge: selectOffer(card.airport_lounge, card.airport_versions?.lounge, card.effective_period, date),
  };
}
