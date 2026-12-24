import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

type E = { slug: string; kind: string; custody: string | null; rails: string[]; privacy: { kind: string; detail: string }[]; btc_withdrawal: string; monogram: string | null; brand_color: string | null; tags: string[] };
const entries: E[] = JSON.parse(readFileSync(new URL("../data/entries.json", import.meta.url), "utf8"));
const by = (s: string) => entries.find((e) => e.slug === s)!;
const platforms = entries.filter((e) => e.kind === "exchange" || e.kind === "app");

test("custody: exactly Bull Bitcoin, Bitcoin Well and VirgoCX are non-custodial", () => {
  assert.equal(platforms.length, 15);
  assert.deepEqual(platforms.filter((e) => e.custody === "non_custodial").map((e) => e.slug).sort(), ["bitcoin-well", "bull-bitcoin", "virgocx"]);
  assert.ok(platforms.every((e) => e.custody === "custodial" || e.custody === "non_custodial"));
});

test("rails: on-chain for all 15, Lightning for 5, Liquid only Bull Bitcoin", () => {
  assert.ok(platforms.every((e) => e.rails.includes("on_chain")));
  assert.deepEqual(platforms.filter((e) => e.rails.includes("lightning")).map((e) => e.slug).sort(), ["bitcoin-well", "bull-bitcoin", "kraken", "kraken-pro", "ndax", "shakepay"]);
  assert.deepEqual(platforms.filter((e) => e.rails.includes("liquid")).map((e) => e.slug), ["bull-bitcoin"]);
});

test("privacy: Payjoin only on Bull Bitcoin, batched on Bull Bitcoin and Bitcoin Well, never CoinJoin", () => {
  assert.deepEqual(platforms.filter((e) => e.privacy.some((p) => p.kind === "payjoin")).map((e) => e.slug), ["bull-bitcoin"]);
  assert.deepEqual(platforms.filter((e) => e.privacy.some((p) => p.kind === "batched")).map((e) => e.slug).sort(), ["bitcoin-well", "bull-bitcoin"]);
  const all = JSON.stringify(entries);
  assert.ok(!/offers CoinJoin|CoinJoin by default/i.test(all));
});

test("NDAX withdrawal fee uses current Flex/Standard/Express tiers", () => {
  const w = by("ndax").btc_withdrawal;
  assert.ok(!w.includes("0.00005"));
  for (const s of ["Flex", "0.00007", "0.00014", "Lightning"]) assert.ok(w.includes(s), s);
});

test("ETFs and brokers carry no custody nuance; every platform has a monogram tile", () => {
  for (const e of entries.filter((x) => x.kind === "etf" || x.kind === "broker")) { assert.equal(e.custody, null); assert.equal(e.monogram, null); }
  assert.ok(platforms.every((e) => e.monogram && /^#[0-9A-F]{6}$/i.test(e.brand_color ?? "")));
  assert.deepEqual(platforms.filter((e) => e.custody === "non_custodial").map((e) => e.slug).sort(), platforms.filter((e) => e.tags.includes("non_custodial")).map((e) => e.slug).sort());
});

test("verified withdrawal facts: Shakepay minimums, Newton $5 subsidy scope, VirgoCX auto-send", () => {
  const sp = by("shakepay").btc_withdrawal;
  assert.ok(sp.includes("0.0005 BTC") && sp.includes("0.00005 BTC") && /first fast withdrawal each calendar month is free/.test(sp));
  assert.ok(/not BTC/.test(by("newton").btc_withdrawal));
  const vx = by("virgocx") as unknown as { custody_note: string; btc_withdrawal: string };
  assert.ok(vx.custody_note.includes("within about 10 minutes") && vx.custody_note.includes("4 hours"));
  assert.ok(vx.btc_withdrawal.includes("$6 CAD"));
});

test("style tightening: no corner dot on monogram tiles; rank column never wraps", () => {
  const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  assert.ok(!css.includes(".mono-tile::after"));
  assert.match(css, /\.table td\.rank \{[^}]*white-space: nowrap/);
  const table = readFileSync(new URL("../src/components/SatsTable.tsx", import.meta.url), "utf8");
  assert.ok(table.includes("Hover or tap any badge for a plain-English explainer."));
});
