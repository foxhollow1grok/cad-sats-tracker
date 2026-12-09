import { q } from "./db";
import type { Entry } from "./types";

const NUM = ["fee_pct","spread_pct","spread_low_pct","recurring_spread_pct","small_order_surcharge","mgmt_fee_pct","mer_pct","commission_cad"] as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function norm(r: any): Entry {
  for (const k of NUM) r[k] = r[k] === null || r[k] === undefined ? null : Number(r[k]);
  r.last_verified = r.last_verified instanceof Date ? r.last_verified.toISOString().slice(0, 10) : String(r.last_verified).slice(0, 10);
  return r as Entry;
}

export async function getEntries(): Promise<Entry[]> {
  const rows = await q("SELECT * FROM entries WHERE published = true ORDER BY name");
  return rows.map(norm);
}

export async function getEntry(slug: string): Promise<Entry | null> {
  const rows = await q("SELECT * FROM entries WHERE slug = $1 AND published = true", [slug]);
  return rows[0] ? norm(rows[0]) : null;
}

export const KIND_LABEL: Record<string, string> = {
  exchange: "Exchange", app: "App", etf: "Bitcoin ETF", broker: "Broker (for ETFs)",
};

export const TAG_LABEL: Record<string, string> = {
  interac: "Interac e-Transfer",
  self_custody: "Withdraw to your own wallet",
  non_custodial: "Non-custodial",
  bitcoin_only: "Bitcoin-only",
  order_book: "Order book",
  recurring: "Recurring buys",
  zero_spread_recurring: "$0-spread recurring buys",
  canadian: "Canadian company",
  etf: "ETF",
  tfsa_rrsp: "TFSA / RRSP",
  broker: "Broker",
  zero_commission: "$0 commission",
};
