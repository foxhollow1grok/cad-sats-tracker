import { test } from "node:test";
import assert from "node:assert/strict";
import { compute, rankBySats } from "../src/lib/pricing";
import { checkEmail } from "../src/lib/validate";
import type { Entry, Prices } from "../src/lib/types";

const prices: Prices = {
  mid: 100000,
  quotes: { ndax: { bid: 99900, ask: 100100, fetchedAt: "" }, kraken: { bid: 99950, ask: 100050, fetchedAt: "" }, bullbitcoin: { bid: 98000, ask: 102400, fetchedAt: "" } },
  fetchedAt: "",
};
const base = { ticker: null, tags: [], live_source: null, fee_pct: null, spread_pct: null, spread_low_pct: null, recurring_spread_pct: null, small_order_surcharge: null, mgmt_fee_pct: null, mer_pct: null, commission_cad: null, fee_summary: null, funding: null, limits: null, btc_withdrawal: null, self_custody: true, summary: null, promo: null, promo_source_url: null, website_url: "https://x", referral_url: null, sources: [], last_verified: "2026-12-09" };
const E = (o: Partial<Entry>): Entry => ({ ...base, slug: "x", name: "X", kind: "exchange", pricing_model: "fee_only", ...o } as Entry);

test("orderbook_live uses ask + fee", () => {
  const r = compute(E({ pricing_model: "orderbook_live", live_source: "ndax", fee_pct: 0.2 }), prices, 100, "once");
  assert.equal(Math.round(r.sats!), Math.round((100 * 0.998) / 100100 * 1e8));
  assert.ok(r.live);
});

test("spread uses recurring rate in weekly mode", () => {
  const e = E({ pricing_model: "spread", spread_pct: 2, spread_low_pct: 0.5, recurring_spread_pct: 0 });
  const once = compute(e, prices, 100, "once");
  const weekly = compute(e, prices, 100, "weekly");
  assert.ok(weekly.sats! > once.sats!);
  assert.equal(Math.round(weekly.sats!), 100000);
  assert.ok(Math.abs(weekly.yearlyCad! - (100 - 100 / 1.02)) < 1e-6); // only week 1 pays the spread
});

test("small-order surcharge applies under $100 only", () => {
  const e = E({ pricing_model: "spread_est", spread_pct: 1, fee_pct: 0.5, small_order_surcharge: 1 });
  const at50 = compute(e, prices, 50, "once");
  const at100 = compute(e, prices, 100, "once");
  assert.ok(at50.costPct! > at100.costPct! + 1.5);
});

test("unpublished is never ranked", () => {
  const r = compute(E({ pricing_model: "unpublished", fee_pct: 1 }), prices, 100, "once");
  assert.equal(r.rankable, false);
  assert.equal(r.sats, null);
});

test("ranking puts most sats first", () => {
  const { ranked } = rankBySats([
    E({ slug: "a", pricing_model: "fee_only", fee_pct: 1.15 }),
    E({ slug: "b", pricing_model: "orderbook_live", live_source: "ndax", fee_pct: 0.2 }),
  ], prices, 100);
  assert.equal(ranked[0].entry.slug, "b");
});

test("no price → not computable", () => {
  const r = compute(E({ pricing_model: "fee_only", fee_pct: 1 }), { ...prices, mid: null }, 100, "once");
  assert.equal(r.rankable, false);
});

test("email checks", () => {
  assert.equal(checkEmail("sonny.c@protonmail.com").ok, true);
  assert.equal(checkEmail("test@gmail.com").ok, false);
  assert.equal(checkEmail("someone@example.com").ok, false);
  assert.equal(checkEmail("someone@mailinator.com").ok, false);
  assert.equal(checkEmail("someone@10minutemail.com").ok, false);
  assert.equal(checkEmail("not-an-email").ok, false);
});
