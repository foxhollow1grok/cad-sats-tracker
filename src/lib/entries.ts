import { q } from "./db";
import type { Entry } from "./types";
import seed from "../../data/entries.json";

// The database is the source for fees, but the custody / privacy / rail qualifiers, brand tiles and the
// corrected NDAX, Shakepay, Newton and VirgoCX withdrawal text live in data/entries.json. Merge them in by slug so the site shows the
// verified data without a schema migration. NDAX's withdrawal text is taken from the JSON (tier fix).
type SeedNuance = Pick<Entry, "custody" | "custody_note" | "rails" | "rail_notes" | "privacy" | "nuance_sources" | "nuance_checked" | "brand_color" | "monogram"> & { btc_withdrawal?: string | null; sources?: Entry["sources"] };
const SEED = new Map<string, SeedNuance>((seed as unknown as (SeedNuance & { slug: string })[]).map((e) => [e.slug, e]));
const OVERRIDE_WITHDRAWAL = new Set(["ndax", "shakepay", "newton", "virgocx"]);
// Platforms whose verified source links were added in data/entries.json; merged into the DB list by URL.
const MERGE_SOURCES = new Set(["shakepay", "newton", "virgocx"]);

function withNuance(e: Entry): Entry {
  const s = SEED.get(e.slug);
  const merged: Entry = {
    ...e,
    custody: s?.custody ?? null,
    custody_note: s?.custody_note ?? null,
    rails: s?.rails ?? [],
    rail_notes: s?.rail_notes ?? {},
    privacy: s?.privacy ?? [],
    nuance_sources: s?.nuance_sources ?? [],
    nuance_checked: s?.nuance_checked ?? null,
    brand_color: s?.brand_color ?? null,
    monogram: s?.monogram ?? null,
  };
  if (s && OVERRIDE_WITHDRAWAL.has(e.slug) && s.btc_withdrawal) merged.btc_withdrawal = s.btc_withdrawal;
  if (s && MERGE_SOURCES.has(e.slug) && s.sources) {
    const have = new Set((e.sources ?? []).map((x) => x.url));
    merged.sources = [...(e.sources ?? []), ...s.sources.filter((x) => !have.has(x.url))];
  }
  return merged;
}

const NUM = ["fee_pct","spread_pct","spread_low_pct","recurring_spread_pct","small_order_surcharge","mgmt_fee_pct","mer_pct","commission_cad"] as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function norm(r: any): Entry {
  for (const k of NUM) r[k] = r[k] === null || r[k] === undefined ? null : Number(r[k]);
  r.last_verified = r.last_verified instanceof Date ? r.last_verified.toISOString().slice(0, 10) : String(r.last_verified).slice(0, 10);
  return r as Entry;
}

export async function getEntries(): Promise<Entry[]> {
  const rows = await q("SELECT * FROM entries WHERE published = true ORDER BY name");
  return rows.map(norm).map(withNuance);
}

export async function getEntry(slug: string): Promise<Entry | null> {
  const rows = await q("SELECT * FROM entries WHERE slug = $1 AND published = true", [slug]);
  return rows[0] ? withNuance(norm(rows[0])) : null;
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
