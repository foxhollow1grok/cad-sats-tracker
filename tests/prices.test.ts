import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { getPrices, resetPriceMemo, describeError } from "../src/lib/prices";

const realFetch = globalThis.fetch;
const realDb = process.env.DATABASE_URL;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function okFor(url: string): Response {
  if (url.includes("kraken")) return json({ result: { XXBTZCAD: { b: ["100"], a: ["102"], c: ["101"] } } });
  if (url.includes("ndax")) return json({ BTC_CAD: { highestBid: "100", lowestAsk: "102", last: "101" } });
  if (url.includes("bullbitcoin")) return json({ result: { element: { price: 10100, precision: 2 } } });
  if (url.includes("coinbase")) return json({ data: { amount: "101" } });
  return json({}, 404);
}

beforeEach(() => {
  delete process.env.DATABASE_URL; // no DB writes or error logging in unit tests
  resetPriceMemo();
});
afterEach(() => {
  globalThis.fetch = realFetch;
  if (realDb) process.env.DATABASE_URL = realDb;
  resetPriceMemo();
});

test("all feeds succeed and send a User-Agent, with a timeout signal", async () => {
  const seen: { ua: string | null; signal: boolean }[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    seen.push({ ua: new Headers(init?.headers).get("user-agent"), signal: !!init?.signal });
    return okFor(String(input));
  }) as typeof fetch;
  const p = await getPrices();
  assert.deepEqual(Object.keys(p.quotes).sort(), ["bullbitcoin", "coinbase", "kraken", "ndax"]);
  assert.equal(p.mid, 101);
  assert.ok(seen.length >= 5);
  assert.ok(seen.every((s) => s.ua && /Satsquatch/.test(s.ua) && s.signal));
});

test("a transient failure on every feed is recovered by one retry", async () => {
  const calls: Record<string, number> = {};
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    const host = new URL(url).host;
    calls[host] = (calls[host] ?? 0) + 1;
    // First call per host fails like a stale keep-alive socket after a frozen serverless instance.
    if (calls[host] === 1) throw Object.assign(new TypeError("fetch failed"), { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
    return okFor(url);
  }) as typeof fetch;
  const p = await getPrices();
  assert.deepEqual(Object.keys(p.quotes).sort(), ["bullbitcoin", "coinbase", "kraken", "ndax"]);
  assert.ok(Object.values(p.quotes).every((q) => !q.stale));
});

test("a feed that fails twice is dropped, the others still load", async () => {
  let ndaxCalls = 0;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("ndax")) {
      ndaxCalls++;
      return json({ error: "busy" }, 503);
    }
    return okFor(url);
  }) as typeof fetch;
  const p = await getPrices();
  assert.equal(ndaxCalls, 2, "one retry");
  assert.ok(!p.quotes.ndax);
  assert.ok(p.quotes.kraken && p.quotes.coinbase && p.quotes.bullbitcoin);
});

test("4xx client errors are not retried", async () => {
  let krakenCalls = 0;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("kraken")) {
      krakenCalls++;
      return json({}, 403);
    }
    return okFor(url);
  }) as typeof fetch;
  const p = await getPrices();
  assert.equal(krakenCalls, 1);
  assert.ok(!p.quotes.kraken);
});

test("describeError reports HTTP status, timeouts and network cause codes", () => {
  assert.equal(describeError(new Error("HTTP 503")), "Error: HTTP 503");
  const t = new Error("timed out");
  t.name = "TimeoutError";
  assert.match(describeError(t), /^timeout after \d+ms$/);
  const net = Object.assign(new TypeError("fetch failed"), { cause: Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND" }) });
  assert.equal(describeError(net), "TypeError: fetch failed (cause: ENOTFOUND getaddrinfo ENOTFOUND)");
});

test("Next.js dynamic-server bailout during static prerender is rethrown, not treated as a feed failure", async () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    throw Object.assign(new Error("Dynamic server usage: Route /calculator couldn't be rendered statically because it used no-store fetch"), { digest: "DYNAMIC_SERVER_USAGE" });
  }) as typeof fetch;
  await assert.rejects(getPrices(), (e: unknown) => (e as { digest?: string }).digest === "DYNAMIC_SERVER_USAGE");
  assert.equal(calls, 5, "no retries of the framework bailout (4 feeds, bullbitcoin makes 2 calls)");
});
