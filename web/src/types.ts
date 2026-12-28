export type BankTier = "A" | "B" | "C";
export type CardNetwork = "Visa" | "Mastercard";
export type CardType = "credit_card" | "debit_card";
export type CardStatus =
  | "active"
  | "legacy_existing_only"
  | "merging_to_taishin"
  | "terminating_2026_12_31";
export type InclusionTag =
  | "standard"
  | "debit_infinite"
  | "tier_equivalent"
  | "independent_issuer";

export interface BankRecord {
  order: number;
  id: string;
  bank_code: string;
  name: string;
  short_name: string;
  group: string;
  is_listed_37_bank: boolean;
  tier: BankTier;
  issuance_status: string;
  has_credit_card: boolean;
  merged_into_bank_id: string | null;
  merger_effective_date: string | null;
  official_url: string;
  credit_card_url: string | null;
  site_tech: string;
  notes: string;
  false_positive_notes: string | null;
}

export interface NetworkBaseline {
  id: string;
  network: CardNetwork;
  tier: string;
  title: string;
  effective_period: { from: string; to: string };
  airport_transfer: {
    eligibility: string;
    paid_fee_min_twd: number;
    summary: string;
    surcharges: string;
  };
  airport_lounge: {
    summary: string;
    paid_fee_min_twd: number;
  };
  source_url: string;
}

export interface SharedPolicy {
  id: string;
  bank_id: string;
  title: string;
  effective_period: { from: string; to: string };
  airport_transfer_policy: string;
  airport_lounge_policy: string;
  source_url: string;
}

export interface AirportOffer {
  policy_ref: string | null;
  has_free_offer: boolean;
  eligibility_rules: string;
  activity_details: string;
  paid_fee_summary: string;
  period?: { from: string; to: string };
  source_url?: string;
  unavailable_on_date?: boolean;
}

export interface AirportTransfer extends AirportOffer {
  free_trips_per_year_max: number | null;
  free_trips_display: string;
  paid_fee_min_twd: number | null;
  surcharges_summary: string | null;
  network_fallback_ref: string | null;
}

export interface AirportLounge extends AirportOffer {
  lounge_systems: string[];
  free_visits_per_year_max: number | null;
  free_visits_display: string;
  companion_free_count: number;
  paid_fee_domestic_twd: number | null;
  paid_fee_overseas_twd: number | null;
  paid_fee_companion_twd: number | null;
  points_redemption_note: string | null;
}

export interface AirportVersion<T extends AirportOffer> {
  period: { from: string; to: string };
  source_url: string;
  details: Partial<T>;
}

export interface CardRecord {
  id: string;
  bank_id: string;
  bank_name: string;
  card_name: string;
  card_type: CardType;
  network: CardNetwork;
  tier: string;
  inclusion_tag: InclusionTag;
  status: CardStatus;
  invitation_only: boolean;
  official_url: string;
  effective_period: {
    from: string;
    to: string;
    note: string | null;
  };
  annual_fee: {
    primary_twd: number;
    supplementary_twd: number;
    supplementary_note: string | null;
    waivable: boolean;
    first_year_free: boolean;
    min_spend_to_waive_twd: number | null;
    waiver_rules: string | null;
    renewal_gift_note: string | null;
  };
  cashback: {
    has_cashback: boolean;
    domestic_rate_pct: number | null;
    overseas_rate_pct: number | null;
    domestic_summary: string | null;
    overseas_summary: string | null;
    caps_and_conditions: string | null;
    alt_reward_type: string | null;
    alt_reward_summary: string | null;
  };
  airport_transfer: AirportTransfer;
  airport_lounge: AirportLounge;
  airport_versions?: {
    transfer?: AirportVersion<AirportTransfer>[];
    lounge?: AirportVersion<AirportLounge>[];
  };
  needs_crawl_verification: string[];
  provenance: {
    last_checked_at: string;
    last_changed_at: string;
    extraction_method: string;
    source_quote: string;
  };
}

export interface ChangelogEvent {
  id: string;
  date: string;
  category: string;
  severity: "major" | "medium" | "low";
  bank_ids: string[];
  title: string;
  summary: string;
}

export interface BankHealth {
  bank_id: string;
  bank_name: string;
  tier: BankTier;
  card_count: number;
  status: string;
  last_checked_at: string;
  last_http_status: number | null;
  tokens_used: number;
  message: string;
}

export interface HealthData {
  version: string;
  last_sync_at: string;
  listed_banks_count: number;
  independent_issuers_count: number;
  total_cards: number;
  active_cards: number;
  tokens_used_last_run: number;
  tokens_used_month: number;
  llm_provider_used: string;
  banks: BankHealth[];
}

export interface AppDataset {
  banks: BankRecord[];
  cards: CardRecord[];
  policies: Record<string, SharedPolicy>;
  baselines: Record<string, NetworkBaseline>;
  changelog: ChangelogEvent[];
  health: HealthData;
}
