import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanUtmSource, isSelfHost, referrerHost, trafficSource, MAX_SOURCE_LEN } from "../src/lib/referrer";

test("referrerHost extracts a bare lowercase hostname and strips www, port, path and query", () => {
  assert.equal(referrerHost("https://www.google.com/search?q=bitcoin+canada"), "google.com");
  assert.equal(referrerHost("https://Old.Reddit.com:8443/r/BitcoinCA/"), "old.reddit.com");
  assert.equal(referrerHost("t.co/abc"), "t.co");
  assert.equal(referrerHost("https://news.ycombinator.com./item?id=1"), "news.ycombinator.com");
});

test("referrerHost rejects empty, non-string, over-long and non-http values", () => {
  assert.equal(referrerHost(""), null);
  assert.equal(referrerHost("   "), null);
  assert.equal(referrerHost(undefined), null);
  assert.equal(referrerHost(42), null);
  assert.equal(referrerHost("javascript:alert(1)"), null);
  assert.equal(referrerHost("mailto:someone@example.com"), null);
  assert.equal(referrerHost("https://" + "a".repeat(3000) + ".com"), null);
  assert.equal(referrerHost("http://"), null);
});

test("referrerHost truncates very long hostnames to a safe length", () => {
  const long = Array.from({ length: 30 }, () => "abcdefghij").join(".") + ".com";
  const h = referrerHost("https://" + long + "/");
  assert.ok(h && h.length <= MAX_SOURCE_LEN);
});

test("isSelfHost recognizes our own domains, subdomains and localhost", () => {
  for (const h of ["satsquatch.ca", "www.satsquatch.ca", "preview.satsquatch.ca", "cad-sats-tracker.vercel.app", "localhost", "127.0.0.1"]) {
    assert.ok(isSelfHost(h.replace(/^www\./, "")) || h === "www.satsquatch.ca", h);
  }
  assert.ok(isSelfHost("www.satsquatch.ca"));
  assert.equal(isSelfHost("notsatsquatch.ca"), false);
  assert.equal(isSelfHost("satsquatch.ca.evil.com"), false);
  assert.equal(isSelfHost("google.com"), false);
});

test("cleanUtmSource lowercases, sanitizes and truncates", () => {
  assert.equal(cleanUtmSource("Reddit"), "reddit");
  assert.equal(cleanUtmSource(" X / Twitter "), "x-twitter");
  assert.equal(cleanUtmSource("<script>"), "script");
  assert.equal(cleanUtmSource(""), null);
  assert.equal(cleanUtmSource("---"), null);
  assert.equal(cleanUtmSource(null), null);
  assert.equal(cleanUtmSource("a".repeat(200))?.length, 60);
});

test("trafficSource: utm_source wins over referrer", () => {
  assert.deepEqual(trafficSource({ ref: "https://www.google.com/", utm: "newsletter" }), { source: "utm:newsletter", kind: "utm" });
});

test("trafficSource: external referrer becomes its hostname", () => {
  assert.deepEqual(trafficSource({ ref: "https://www.reddit.com/r/BitcoinCA/comments/x", utm: "" }), { source: "reddit.com", kind: "referral" });
  assert.deepEqual(trafficSource({ ref: "https://t.co/xyz" }), { source: "t.co", kind: "referral" });
});

test("trafficSource: self-referrals are internal, empty referrer is direct", () => {
  assert.deepEqual(trafficSource({ ref: "https://satsquatch.ca/platforms" }), { source: "internal", kind: "internal" });
  assert.deepEqual(trafficSource({ ref: "https://www.satsquatch.ca/" }), { source: "internal", kind: "internal" });
  assert.deepEqual(trafficSource({ ref: "https://cad-sats-tracker.vercel.app/" }), { source: "internal", kind: "internal" });
  assert.deepEqual(trafficSource({ ref: "" }), { source: "direct", kind: "direct" });
  assert.deepEqual(trafficSource({}), { source: "direct", kind: "direct" });
});

test("trafficSource: the beacon's own Referer header (our page) is never counted as a referral", () => {
  assert.deepEqual(trafficSource({ headerReferer: "https://satsquatch.ca/compare/ndax-vs-shakepay" }), { source: "direct", kind: "direct" });
  // Legacy beacons that send no ref field can still use an external header referer.
  assert.deepEqual(trafficSource({ headerReferer: "https://duckduckgo.com/" }), { source: "duckduckgo.com", kind: "referral" });
  // But if the client explicitly reported an empty document.referrer, it's direct.
  assert.deepEqual(trafficSource({ ref: "", headerReferer: "https://duckduckgo.com/" }), { source: "direct", kind: "direct" });
});
