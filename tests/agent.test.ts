import { test } from "node:test";
import assert from "node:assert/strict";
import { homeMarkdown, notFoundMarkdown, wantsMarkdown } from "../src/lib/agent-markdown";
import { platformDescription, trimDescription } from "../src/lib/seo-description";
import { organizationLd } from "../src/lib/jsonld";

test("wantsMarkdown detects explicit markdown preference only", () => {
  assert.equal(wantsMarkdown("text/markdown"), true);
  assert.equal(wantsMarkdown("text/markdown, text/html;q=0.5"), true);
  assert.equal(wantsMarkdown("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"), false);
  assert.equal(wantsMarkdown("*/*"), false);
  assert.equal(wantsMarkdown(null), false);
  assert.equal(wantsMarkdown("text/markdown;q=0"), false);
  assert.equal(wantsMarkdown("text/html, text/markdown;q=0.8"), false);
});

test("markdown bodies link to sitemap and llms.txt", () => {
  assert.ok(homeMarkdown().length > 500);
  const nf = notFoundMarkdown("/nope");
  assert.ok(nf.length > 20 && nf.includes("/sitemap.xml") && nf.includes("/llms.txt"));
});

test("platform descriptions are 110-155 chars", () => {
  const cases = [
    { name: "3iQ Bitcoin ETF (BTCQ)", kind: "etf" as const, fee_summary: "Management fee 1.00%, MER 1.47%.", mer_pct: 1.47, commission_cad: null },
    { name: "TD Direct Investing (for ETFs)", kind: "broker" as const, fee_summary: "$9.99 per online stock/ETF trade ($7.00 for active traders).", mer_pct: null, commission_cad: 9.99 },
    { name: "NDAX", kind: "exchange" as const, fee_summary: "Flat 0.20% trading fee on every buy and sell, charged on top of the order-book price. No volume tiers, no maker/taker split.", mer_pct: null, commission_cad: null },
  ];
  for (const c of cases) {
    const d = platformDescription(c);
    assert.ok(d.length >= 110 && d.length <= 155, `${c.name}: ${d.length}`);
  }
  assert.equal(platformDescription(cases[2]), cases[2].fee_summary, "good-length summaries are kept");
  assert.ok(trimDescription("word ".repeat(60)).length <= 155);
});

test("Organization schema has contactPoint and address", () => {
  const org = organizationLd() as { contactPoint?: { url?: string }; address?: { addressCountry?: string } };
  assert.ok(org.contactPoint?.url?.endsWith("/contact"));
  assert.equal(org.address?.addressCountry, "CA");
});
