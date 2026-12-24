export type Kind = "exchange" | "app" | "etf" | "broker";
export type PricingModel =
  | "orderbook_live" | "orderbook_est" | "quote_live" | "spread" | "spread_est"
  | "fee_only" | "unpublished" | "etf" | "broker";

export type Custody = "custodial" | "non_custodial";
export type Rail = "on_chain" | "lightning" | "liquid";
export interface PrivacyFeature { kind: "payjoin" | "batched"; label: string; detail: string }
export interface SourceLink { label: string; url: string }

export interface Entry {
  slug: string;
  name: string;
  kind: Kind;
  ticker: string | null;
  tags: string[];
  pricing_model: PricingModel;
  live_source: string | null;
  fee_pct: number | null;
  spread_pct: number | null;
  spread_low_pct: number | null;
  recurring_spread_pct: number | null;
  small_order_surcharge: number | null;
  mgmt_fee_pct: number | null;
  mer_pct: number | null;
  commission_cad: number | null;
  fee_summary: string | null;
  funding: string | null;
  limits: string | null;
  btc_withdrawal: string | null;
  self_custody: boolean;
  summary: string | null;
  promo: string | null;
  promo_source_url: string | null;
  website_url: string;
  referral_url: string | null;
  sources: SourceLink[];
  // Custody, privacy and withdrawal-rail qualifiers (exchanges/apps only; null/empty for ETFs and brokers).
  custody: Custody | null;
  custody_note: string | null;
  rails: Rail[];
  rail_notes: Partial<Record<Rail, string>>;
  privacy: PrivacyFeature[];
  nuance_sources: SourceLink[];
  nuance_checked: string | null;
  // Signature brand colour (accent only) and 2-letter monogram for the 24x24 tile. No third-party logo files.
  brand_color: string | null;
  monogram: string | null;
  last_verified: string;
}

export interface Quote { bid: number; ask: number; last?: number; fetchedAt: string; stale?: boolean }
export interface Prices {
  mid: number | null;            // reference mid-market BTC/CAD
  quotes: Record<string, Quote>; // kraken, ndax, bullbitcoin(ask = buy price), coinbase(spot)
  fetchedAt: string;
}
