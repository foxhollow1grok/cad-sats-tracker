import { q, hasDb, logError } from "./db";
import type { Prices, Quote } from "./types";

const UA = { "User-Agent": "Satsquatch/1.0 (+https://satsquatch.ca; bitcoin price comparison)", Accept: "application/json" };
// never serve a cached upstream body: Next's data cache is stale-while-revalidate and can hand back old quotes on serverless
const OPTS = { headers: UA, cache: "no-store" } as const;

// Hardening for intermittent upstream failures (see loadPrices):
// - every upstream call has a timeout, so one hung connection can't stall the page;
// - a failed call is retried once after a short backoff, which clears transient network/socket errors
//   (e.g. a stale keep-alive socket reused after a serverless instance was frozen);
// - each failed feed is logged with its exact reason (HTTP status, timeout, network cause code, bad payload).
export const FEED_TIMEOUT_MS = 5000;
export const FEED_RETRY_DELAY_MS = 300;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * True for Next.js's internal "Dynamic server usage" bailout (digest DYNAMIC_SERVER_USAGE).
 * Pages with `export const revalidate` (e.g. /calculator) are prerendered statically at build time and on ISR
 * revalidation; a `no-store` fetch throws this so Next can switch the render to dynamic. It is not a feed failure.
 */
export function isDynamicServerError(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { digest?: unknown }).digest === "DYNAMIC_SERVER_USAGE";
}

/** Human-readable reason for a failed fetch, including the underlying network cause code when present. */
export function describeError(e: unknown): string {
  if (e instanceof Error) {
    const cause = (e as Error & { cause?: unknown }).cause;
    let causeText = "";
    if (cause instanceof Error) {
      const code = (cause as Error & { code?: string }).code;
      causeText = ` (cause: ${code ? code + " " : ""}${cause.message})`.slice(0, 200);
    } else if (cause && typeof cause === "object" && "code" in cause) {
      causeText = ` (cause: ${String((cause as { code: unknown }).code)})`;
    }
    if (e.name === "TimeoutError" || e.name === "AbortError") return `timeout after ${FEED_TIMEOUT_MS}ms`;
    return `${e.name}: ${e.message}${causeText}`.slice(0, 300);
  }
  return String(e).slice(0, 300);
}

async function fetchJson(url: string, init: RequestInit = {}): Promise<unknown> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await sleep(FEED_RETRY_DELAY_MS);
    try {
      const r = await fetch(url, { ...OPTS, ...init, headers: { ...UA, ...(init.headers ?? {}) }, cache: "no-store", signal: AbortSignal.timeout(FEED_TIMEOUT_MS) });
      if (!r.ok) {
        const err = new Error(`HTTP ${r.status}`);
        // 4xx other than 408/429 won't fix itself on retry.
        if (r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) throw Object.assign(err, { noRetry: true });
        throw err;
      }
      return await r.json();
    } catch (e) {
      lastErr = e;
      // Next.js uses this error to bail a static prerender into dynamic rendering; it must reach the framework unchanged.
      if (isDynamicServerError(e) || (e as { noRetry?: boolean })?.noRetry) break;
    }
  }
  throw lastErr;
}

const num = (v: unknown, source: string): number => {
  const n = +(v as number);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`${source}: bad payload`);
  return n;
};

async function kraken(): Promise<Quote> {
  const j = (await fetchJson("https://api.kraken.com/0/public/Ticker?pair=XBTCAD")) as { result?: { XXBTZCAD?: { b: string[]; a: string[]; c: string[] } }; error?: unknown[] };
  const t = j.result?.XXBTZCAD;
  if (!t) throw new Error(`kraken: bad payload${Array.isArray(j.error) && j.error.length ? ` (${j.error.join("; ").slice(0, 120)})` : ""}`);
  return { bid: num(t.b[0], "kraken"), ask: num(t.a[0], "kraken"), last: num(t.c[0], "kraken"), fetchedAt: new Date().toISOString() };
}

async function ndax(): Promise<Quote> {
  const j = (await fetchJson("https://core.ndax.io/v1/ticker")) as Record<string, { highestBid: string; lowestAsk: string; last: string }>;
  const t = j?.BTC_CAD;
  if (!t) throw new Error("ndax: bad payload");
  return { bid: num(t.highestBid, "ndax"), ask: num(t.lowestAsk, "ndax"), last: num(t.last, "ndax"), fetchedAt: new Date().toISOString() };
}

async function bullbitcoin(): Promise<Quote> {
  const body = (from: string, to: string) => JSON.stringify({ jsonrpc: "2.0", id: "1", method: "getUserRate", params: { element: { fromCurrency: from, toCurrency: to } } });
  const call = async (from: string, to: string) => {
    const j = (await fetchJson("https://www.bullbitcoin.com/api/price", { method: "POST", headers: { "content-type": "application/json" }, body: body(from, to) })) as {
      result?: { element?: { price?: number; precision?: number } };
    };
    const el = j.result?.element;
    if (!el?.price) throw new Error("bullbitcoin: bad payload");
    return num(el.price / Math.pow(10, el.precision ?? 2), "bullbitcoin");
  };
  const [buy, sell] = await Promise.all([call("CAD", "BTC"), call("BTC", "CAD")]);
  return { bid: sell, ask: buy, fetchedAt: new Date().toISOString() };
}

async function coinbase(): Promise<Quote> {
  const j = (await fetchJson("https://api.coinbase.com/v2/prices/BTC-CAD/spot")) as { data?: { amount?: string } };
  const p = num(j.data?.amount, "coinbase");
  return { bid: p, ask: p, last: p, fetchedAt: new Date().toISOString() };
}

const SOURCES: Record<string, () => Promise<Quote>> = { kraken, ndax, bullbitcoin, coinbase };

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// Short in-process memo (15s) so a busy page can't hammer the exchanges; far shorter than the old 60s SWR cache.
let memo: { at: number; p: Promise<Prices> } | null = null;
export function getPrices(): Promise<Prices> {
  if (memo && Date.now() - memo.at < 15_000) return memo.p;
  const p = loadPrices();
  memo = { at: Date.now(), p };
  p.catch(() => { if (memo?.p === p) memo = null; });
  return p;
}

/** Test helper: drop the in-process memo. */
export function resetPriceMemo() {
  memo = null;
}

async function loadPrices(): Promise<Prices> {
  const quotes: Record<string, Quote> = {};
  const reasons: Record<string, string> = {};
  const names = Object.keys(SOURCES);
  const results = await Promise.allSettled(names.map(async (k) => [k, await SOURCES[k]()] as const));
  // Never swallow Next's static-generation bailout: rethrow it so Next renders the route dynamically with live prices,
  // instead of logging a bogus "all feeds failed" and baking stale "Est." snapshots into the prerendered page.
  for (const r of results) if (r.status === "rejected" && isDynamicServerError(r.reason)) throw r.reason;
  results.forEach((r, i) => {
    if (r.status === "fulfilled") quotes[r.value[0]] = r.value[1];
    else reasons[names[i]] = describeError(r.reason);
  });

  const missing = names.filter((k) => !quotes[k]);
  if (hasDb()) {
    try {
      // Save fresh quotes; fall back to last saved quote for any feed that failed.
      for (const [k, v] of Object.entries(quotes)) {
        await q(
          `INSERT INTO price_snapshots (source,bid,ask,last,fetched_at) VALUES ($1,$2,$3,$4,now())
           ON CONFLICT (source) DO UPDATE SET bid=EXCLUDED.bid, ask=EXCLUDED.ask, last=EXCLUDED.last, fetched_at=now() WHERE price_snapshots.fetched_at < now() - interval '60 seconds'`,
          [k, v.bid, v.ask, v.last ?? null]
        );
      }
      if (missing.length) {
        const rows = await q("SELECT * FROM price_snapshots WHERE source = ANY($1)", [missing]);
        for (const r of rows) quotes[r.source] = { bid: +r.bid, ask: +r.ask, last: r.last ? +r.last : undefined, fetchedAt: new Date(r.fetched_at).toISOString(), stale: true };
        // Same "feeds failed: a,b" prefix as before, now followed by the exact reason per feed.
        await logError("prices", `feeds failed: ${missing.join(",")} | ${missing.map((k) => `${k}: ${reasons[k]}`).join(" | ")}`);
      }
    } catch (e) {
      await logError("prices:snapshot", e);
    }
  } else if (missing.length) {
    console.error("[prices]", `feeds failed: ${missing.join(",")} | ${missing.map((k) => `${k}: ${reasons[k]}`).join(" | ")}`);
  }

  // Reference mid-market = median of order-book mids (Kraken, NDAX) and Coinbase spot.
  const mids: number[] = [];
  for (const k of ["kraken", "ndax"]) if (quotes[k]) mids.push((quotes[k].bid + quotes[k].ask) / 2);
  if (quotes.coinbase) mids.push(quotes.coinbase.last ?? quotes.coinbase.ask);
  return { mid: mids.length ? median(mids) : null, quotes, fetchedAt: new Date().toISOString() };
}
