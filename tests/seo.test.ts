import { test } from "node:test";
import assert from "node:assert/strict";
import { COMPARISONS, comparePath, comparisonsFor, getComparison, resolvePair } from "../src/lib/comparisons";
import { breadcrumbLd, datasetLd, faqLd, graphLd, organizationLd, serializeLd, webSiteLd } from "../src/lib/jsonld";
import { pageOg } from "../src/lib/og";
import { SITE_URL } from "../src/lib/site";

const EXPECTED = ["ndax-vs-kraken-pro", "ndax-vs-shakepay", "shakepay-vs-newton", "wealthsimple-vs-shakepay", "bull-bitcoin-vs-ndax"];

test("curated comparison list has the first 5 pairs, unique slugs matching a/b", () => {
  assert.deepEqual(COMPARISONS.map((c) => c.slug), EXPECTED);
  assert.equal(new Set(COMPARISONS.map((c) => c.slug)).size, COMPARISONS.length);
  for (const c of COMPARISONS) {
    assert.equal(c.slug, c.a + "-vs-" + c.b);
    assert.notEqual(c.a, c.b);
    assert.ok(c.faq.length >= 3 && c.faq.length <= 4, c.slug + " should have 3-4 FAQs");
    assert.ok(c.title.length > 10 && c.description.length > 50);
  }
});

test("canonical pair lookup returns ok", () => {
  for (const slug of EXPECTED) {
    const r = resolvePair(slug);
    assert.equal(r.kind, "ok");
    if (r.kind === "ok") assert.equal(r.comparison.slug, slug);
    assert.equal(getComparison(slug)?.slug, slug);
  }
});

test("reversed pairs redirect to the canonical URL", () => {
  const cases: Record<string, string> = {
    "kraken-pro-vs-ndax": "/compare/ndax-vs-kraken-pro",
    "shakepay-vs-ndax": "/compare/ndax-vs-shakepay",
    "newton-vs-shakepay": "/compare/shakepay-vs-newton",
    "shakepay-vs-wealthsimple": "/compare/wealthsimple-vs-shakepay",
    "ndax-vs-bull-bitcoin": "/compare/bull-bitcoin-vs-ndax",
    "Shakepay-vs-NDAX": "/compare/ndax-vs-shakepay",
    "NDAX-vs-Shakepay": "/compare/ndax-vs-shakepay",
  };
  for (const [input, to] of Object.entries(cases)) {
    const r = resolvePair(input);
    assert.equal(r.kind, "redirect", input);
    if (r.kind === "redirect") assert.equal(r.to, to, input);
  }
});

test("unknown or malformed pairs are missing", () => {
  for (const p of ["foo-vs-bar", "ndax", "ndax-vs-", "-vs-ndax", "ndax-vs-ndax", "ndax-vs-shakepay-vs-newton", ""]) {
    assert.equal(resolvePair(p).kind, "missing", p);
  }
});

test("comparisonsFor finds related pairs for platform pages", () => {
  const ndax = comparisonsFor("ndax").map((x) => x.comparison.slug).sort();
  assert.deepEqual(ndax, ["bull-bitcoin-vs-ndax", "ndax-vs-kraken-pro", "ndax-vs-shakepay"]);
  const shake = comparisonsFor("shakepay");
  assert.equal(shake.length, 3);
  assert.ok(shake.every((x) => x.selfShort === "Shakepay" && x.otherShort !== "Shakepay"));
  assert.deepEqual(comparisonsFor("questrade"), []);
  assert.equal(comparePath("ndax-vs-shakepay"), "/compare/ndax-vs-shakepay");
});

test("JSON-LD builders produce valid schema.org nodes", () => {
  const org = organizationLd();
  assert.equal(org["@type"], "Organization");
  assert.equal(org.url, SITE_URL);
  const site = webSiteLd();
  assert.equal(site["@type"], "WebSite");
  assert.deepEqual(site.publisher, { "@id": org["@id"] });

  const ds = datasetLd({ path: "/", name: "n", description: "d", modified: "2026-12-21T00:00:00Z" });
  assert.equal(ds["@type"], "Dataset");
  assert.equal(ds.url, SITE_URL);
  assert.match(String(ds.citation), /Satsquatch/);
  assert.equal(ds.dateModified, "2026-12-21T00:00:00Z");

  const bc = breadcrumbLd([{ name: "Home", path: "/" }, { name: "X", path: "/compare/ndax-vs-shakepay" }]) as { itemListElement: { position: number; item: string }[] };
  assert.equal(bc.itemListElement.length, 2);
  assert.equal(bc.itemListElement[0].item, SITE_URL);
  assert.equal(bc.itemListElement[1].position, 2);
  assert.equal(bc.itemListElement[1].item, SITE_URL + "/compare/ndax-vs-shakepay");

  const faq = faqLd([{ q: "Q?", a: "A." }]) as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
  assert.equal(faq.mainEntity[0].name, "Q?");
  assert.equal(faq.mainEntity[0].acceptedAnswer.text, "A.");

  const g = graphLd([org, site, ds]);
  assert.equal(g["@context"], "https://schema.org");
  assert.equal((g["@graph"] as unknown[]).length, 3);
});

test("serializeLd escapes < so script tags cannot break out", () => {
  const s = serializeLd({ a: "</script><b>" });
  assert.ok(!s.includes("<"));
  assert.deepEqual(JSON.parse(s), { a: "</script><b>" });
});

test("pageOg sets per-page Open Graph title, description and url", () => {
  const og = pageOg("How we calculate", "Desc", "/methodology");
  assert.equal(og.openGraph?.title, "How we calculate | Satsquatch");
  assert.equal((og.openGraph as { url?: string }).url, "/methodology");
  assert.equal(og.openGraph?.description, "Desc");
  assert.equal((og.twitter as { card?: string }).card, "summary_large_image");
});
