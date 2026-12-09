// Usage: DATABASE_URL=... node scripts/db-setup.mjs
// Creates tables (idempotent) and upserts seed entries from data/entries.json.
import { neon } from "@neondatabase/serverless";
import fs from "node:fs";

const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL missing"); process.exit(1); }
const sql = neon(url);
const VERIFIED = process.env.SEED_VERIFIED_DATE || "2026-12-09";

const schema = fs.readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
for (const stmt of schema.split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) {
  await sql.query(stmt);
}
console.log("schema ok");

const entries = JSON.parse(fs.readFileSync(new URL("../data/entries.json", import.meta.url), "utf8"));
for (const e of entries) {
  await sql.query(
    `INSERT INTO entries (slug,name,kind,ticker,tags,pricing_model,live_source,fee_pct,spread_pct,spread_low_pct,recurring_spread_pct,small_order_surcharge,mgmt_fee_pct,mer_pct,commission_cad,fee_summary,funding,limits,btc_withdrawal,self_custody,summary,promo,promo_source_url,website_url,sources,last_verified)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
     ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name,kind=EXCLUDED.kind,ticker=EXCLUDED.ticker,tags=EXCLUDED.tags,pricing_model=EXCLUDED.pricing_model,live_source=EXCLUDED.live_source,fee_pct=EXCLUDED.fee_pct,spread_pct=EXCLUDED.spread_pct,spread_low_pct=EXCLUDED.spread_low_pct,recurring_spread_pct=EXCLUDED.recurring_spread_pct,small_order_surcharge=EXCLUDED.small_order_surcharge,mgmt_fee_pct=EXCLUDED.mgmt_fee_pct,mer_pct=EXCLUDED.mer_pct,commission_cad=EXCLUDED.commission_cad,fee_summary=EXCLUDED.fee_summary,funding=EXCLUDED.funding,limits=EXCLUDED.limits,btc_withdrawal=EXCLUDED.btc_withdrawal,self_custody=EXCLUDED.self_custody,summary=EXCLUDED.summary,promo=EXCLUDED.promo,promo_source_url=EXCLUDED.promo_source_url,website_url=EXCLUDED.website_url,sources=EXCLUDED.sources,last_verified=EXCLUDED.last_verified,updated_at=now()`,
    [e.slug, e.name, e.kind, e.ticker ?? null, e.tags ?? [], e.pricing_model, e.live_source ?? null,
     e.fee_pct ?? null, e.spread_pct ?? null, e.spread_low_pct ?? null, e.recurring_spread_pct ?? null, e.small_order_surcharge ?? null,
     e.mgmt_fee_pct ?? null, e.mer_pct ?? null, e.commission_cad ?? null, e.fee_summary ?? null, e.funding ?? null, e.limits ?? null,
     e.btc_withdrawal ?? null, !!e.self_custody, e.summary ?? null, e.promo ?? null, e.promo_source_url ?? null, e.website_url,
     JSON.stringify(e.sources ?? []), e.last_verified ?? VERIFIED]
  );
}
console.log(`seeded ${entries.length} entries`);

// Next 8 Mondays as open sponsor weeks
const today = new Date();
const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7));
for (let i = 0; i < 8; i++) {
  const wk = new Date(d); wk.setUTCDate(d.getUTCDate() + i * 7);
  await sql.query(`INSERT INTO sponsor_weeks (week_start, price_cad) VALUES ($1, 49) ON CONFLICT (week_start) DO NOTHING`, [wk.toISOString().slice(0, 10)]);
}
console.log("sponsor weeks ok");
