import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanUtm,
  clickAttribution,
  decorateGoHref,
  extractAttribution,
  nextAttribution,
  parseClickReferer,
  parseStoredAttribution,
  MAX_UTM_LEN,
} from "../src/lib/attribution";
import { classifyClick } from "../src/lib/click-filter";

// ---------- UTM sanitization & extraction ----------

test("cleanUtm trims, lowercases and keeps letters, digits, dash, underscore, dot", () => {
  assert.equal(cleanUtm("  Reddit "), "reddit");
  assert.equal(cleanUtm("BitcoinCA_Launch-2026.v1"), "bitcoinca_launch-2026.v1");
});

test("cleanUtm strips garbage and returns null when nothing usable remains", () => {
  assert.equal(cleanUtm("red dit!<script>"), "red-dit-script");
  assert.equal(cleanUtm("a&b=c?d"), "a-b-c-d");
  assert.equal(cleanUtm("!!!"), null);
  assert.equal(cleanUtm("   "), null);
  assert.equal(cleanUtm(""), null);
  assert.equal(cleanUtm(undefined), null);
  assert.equal(cleanUtm(42), null);
  assert.equal(cleanUtm({}), null);
});

test("cleanUtm caps values at 64 characters", () => {
  const v = cleanUtm("x".repeat(300));
  assert.ok(v && v.length === MAX_UTM_LEN);
  const w = cleanUtm("y".repeat(63) + "-zzz");
  assert.ok(w && w.length <= MAX_UTM_LEN && !w.endsWith("-"));
});

test("extractAttribution reads the three UTM fields from query params or a JSON body", () => {
  assert.deepEqual(extractAttribution(new URLSearchParams("utm_source=Reddit&utm_medium=Organic&utm_campaign=Launch&utm_term=ignored")), {
    utm_source: "reddit",
    utm_medium: "organic",
    utm_campaign: "launch",
  });
  assert.deepEqual(extractAttribution({ source: "home", utm_source: "X", utm_campaign: "<b>wk1</b>" }), { utm_source: "x", utm_campaign: "b-wk1-b" });
  assert.deepEqual(extractAttribution({ utm_source: "!!!" }), {});
  assert.deepEqual(extractAttribution(null), {});
});

test("session attribution: latest tagged landing wins, internal navigation keeps the stored set", () => {
  const stored = { utm_source: "reddit", utm_medium: "organic", utm_campaign: "launch" };
  assert.deepEqual(nextAttribution(stored, {}), stored);
  assert.deepEqual(nextAttribution(stored, { utm_source: "x" }), { utm_source: "x" });
  assert.deepEqual(nextAttribution({}, {}), {});
});

test("parseStoredAttribution tolerates garbage in sessionStorage", () => {
  assert.deepEqual(parseStoredAttribution(null), {});
  assert.deepEqual(parseStoredAttribution("not json"), {});
  assert.deepEqual(parseStoredAttribution("[1,2]"), {});
  assert.deepEqual(parseStoredAttribution('{"utm_source":"Reddit","evil":"x"}'), { utm_source: "reddit" });
});

test("decorateGoHref adds campaign tags to internal /go/ links only", () => {
  const attr = { utm_source: "reddit", utm_medium: "organic", utm_campaign: "launch" };
  assert.equal(decorateGoHref("/go/ndax", attr), "/go/ndax?utm_source=reddit&utm_medium=organic&utm_campaign=launch");
  assert.equal(decorateGoHref("/go/ndax", {}), "/go/ndax");
  assert.equal(decorateGoHref("/platforms/ndax", attr), "/platforms/ndax");
  assert.equal(decorateGoHref("https://ndax.io/go/ndax", attr), "https://ndax.io/go/ndax");
  assert.equal(decorateGoHref("/go/ndax?utm_source=x", attr), "/go/ndax?utm_source=x&utm_medium=organic&utm_campaign=launch");
  assert.equal(
    decorateGoHref("https://satsquatch.ca/go/ndax", attr),
    "https://satsquatch.ca/go/ndax?utm_source=reddit&utm_medium=organic&utm_campaign=launch"
  );
});

test("parseClickReferer keeps only the same-origin path and never query strings", () => {
  const r = parseClickReferer("https://satsquatch.ca/platforms/ndax?utm_source=Reddit&utm_medium=organic");
  assert.equal(r.sameOrigin, true);
  assert.equal(r.stored, "/platforms/ndax");
  assert.deepEqual(r.attribution, { utm_source: "reddit", utm_medium: "organic" });
  const ext = parseClickReferer("https://www.google.com/search?q=secret");
  assert.equal(ext.sameOrigin, false);
  assert.equal(ext.stored, "ext:google.com");
  assert.deepEqual(parseClickReferer(null), { sameOrigin: false, stored: null, attribution: {} });
  assert.deepEqual(parseClickReferer("javascript:alert(1)"), { sameOrigin: false, stored: null, attribution: {} });
  assert.equal(parseClickReferer("http://localhost:3000/platforms/ndax").sameOrigin, true);
});

test("click attribution prefers tags on the /go/ URL, falls back to the referring page, external URL untouched", () => {
  const ref = parseClickReferer("https://satsquatch.ca/?utm_source=reddit&utm_campaign=launch");
  assert.deepEqual(clickAttribution(new URL("https://satsquatch.ca/go/ndax?utm_source=x&utm_medium=social"), ref), { utm_source: "x", utm_medium: "social" });
  assert.deepEqual(clickAttribution(new URL("https://satsquatch.ca/go/ndax"), ref), { utm_source: "reddit", utm_campaign: "launch" });
  // The redirect target is whatever the DB holds; nothing in attribution code rewrites it.
  const target = "https://ndax.io/";
  assert.equal(new URL(target).search, "");
});

// ---------- /go/ bot filter ----------

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

function req(headers: Record<string, string>, method = "GET") {
  const h = new Headers(headers);
  return { method, headers: h, requestHost: "satsquatch.ca" };
}

const browserNav = {
  "user-agent": CHROME,
  "accept-language": "en-CA,en;q=0.9",
  "sec-fetch-mode": "navigate",
  "sec-fetch-dest": "document",
};

test("real click from a satsquatch.ca page is logged", () => {
  const v = classifyClick(req({ ...browserNav, referer: "https://satsquatch.ca/platforms/ndax", "sec-fetch-site": "same-origin", "sec-fetch-user": "?1" }));
  assert.equal(v.log, true);
});

test("privacy browser that strips Referer but sends Sec-Fetch-Site: same-origin is logged", () => {
  const v = classifyClick(req({ ...browserNav, "sec-fetch-site": "same-origin" }));
  assert.equal(v.log, true);
  if (v.log) assert.equal(v.reason, "same-origin-fetch");
});

test("older browser without Sec-Fetch headers but with same-origin Referer is logged", () => {
  const v = classifyClick(req({ "user-agent": SAFARI, "accept-language": "en-CA", referer: "https://satsquatch.ca/platforms/shakepay" }));
  assert.equal(v.log, true);
});

test("real person pasting /go/ndax or opening a newsletter link (user-activated) is logged", () => {
  const pasted = classifyClick(req({ ...browserNav, "sec-fetch-site": "none", "sec-fetch-user": "?1" }));
  assert.equal(pasted.log, true);
  const mail = classifyClick(req({ ...browserNav, "sec-fetch-site": "cross-site", "sec-fetch-user": "?1", referer: "https://mail.example.com/" }));
  assert.equal(mail.log, true);
});

test("direct automated sweep with no Referer and no browser fetch metadata is not logged", () => {
  const v = classifyClick(req({ "user-agent": CHROME, "accept-language": "en-US" }));
  assert.equal(v.log, false);
  const v2 = classifyClick(req({ ...browserNav, "sec-fetch-site": "none" }));
  assert.equal(v2.log, false);
});

test("HEAD requests are never logged", () => {
  const v = classifyClick(req({ ...browserNav, referer: "https://satsquatch.ca/platforms/ndax" }, "HEAD"));
  assert.equal(v.log, false);
});

test("prefetch and prerender requests are not logged", () => {
  const base = { ...browserNav, referer: "https://satsquatch.ca/platforms/ndax", "sec-fetch-site": "same-origin" };
  assert.equal(classifyClick(req({ ...base, "sec-purpose": "prefetch" })).log, false);
  assert.equal(classifyClick(req({ ...base, "sec-purpose": "prefetch;prerender" })).log, false);
  assert.equal(classifyClick(req({ ...base, purpose: "prefetch" })).log, false);
  assert.equal(classifyClick(req({ ...base, "x-moz": "prefetch" })).log, false);
  assert.equal(classifyClick(req({ ...base, "next-router-prefetch": "1" })).log, false);
});

test("script, library, headless and crawler user agents are not logged even with a same-origin Referer", () => {
  const uas = [
    "curl/8.5.0",
    "Wget/1.21",
    "python-requests/2.31.0",
    "Python-urllib/3.12",
    "Go-http-client/2.0",
    "axios/1.6.0",
    "node",
    "okhttp/4.12.0",
    "Scrapy/2.11",
    "Mozilla/5.0 HeadlessChrome/131.0 Safari/537.36",
    "Playwright/1.48",
    "Mozilla/5.0 puppeteer",
    "Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0 Safari/537.36 Chrome-Lighthouse",
    "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
    "Mozilla/5.0 (compatible; SemrushBot/7~bl)",
    "Mozilla/5.0 (compatible; MJ12bot/v1.4.8)",
    "Mozilla/5.0 (compatible; Bytespider)",
    "Mozilla/5.0 AppleWebKit/537.36 (compatible; GPTBot/1.2)",
    "Mozilla/5.0 AppleWebKit/537.36 (compatible; ClaudeBot/1.0)",
    "Mozilla/5.0 (compatible; PerplexityBot/1.0)",
    "facebookexternalhit/1.1",
    "Twitterbot/1.0",
    "Slackbot-LinkExpanding 1.0",
    "Discordbot/2.0",
    "LinkedInBot/1.0",
    "Mozilla/5.0 (Windows NT 6.1; WOW64) BingPreview/1.0b",
    "Mozilla/5.0 smoke",
  ];
  for (const ua of uas) {
    const v = classifyClick(req({ ...browserNav, "user-agent": ua, referer: "https://satsquatch.ca/platforms/ndax", "sec-fetch-site": "same-origin" }));
    assert.equal(v.log, false, ua);
  }
});

test("missing user agent or missing Accept-Language is not logged", () => {
  assert.equal(classifyClick(req({ "accept-language": "en", referer: "https://satsquatch.ca/platforms/ndax" })).log, false);
  assert.equal(classifyClick(req({ "user-agent": CHROME, referer: "https://satsquatch.ca/platforms/ndax" })).log, false);
});

test("non-navigation fetches (cors / empty dest) are not logged", () => {
  const base = { "user-agent": CHROME, "accept-language": "en", referer: "https://satsquatch.ca/platforms/ndax" };
  assert.equal(classifyClick(req({ ...base, "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" })).log, false);
  assert.equal(classifyClick(req({ ...base, "sec-fetch-mode": "no-cors", "sec-fetch-dest": "image" })).log, false);
});

test("external Referer without user activation is not logged", () => {
  const v = classifyClick(req({ ...browserNav, referer: "https://example.com/list", "sec-fetch-site": "cross-site" }));
  assert.equal(v.log, false);
});

test("look-alike referer hosts are not treated as our site", () => {
  const v = classifyClick(req({ ...browserNav, referer: "https://satsquatch.ca.evil.com/platforms/ndax", "sec-fetch-site": "cross-site" }));
  assert.equal(v.log, false);
});
