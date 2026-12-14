import { q, hasDb, logError } from "./db";
import type { Prices, Quote } from "./types";

const UA = { "User-Agent": "cad-sats-tracker/1.0 (+https://github.com/foxhollow1grok/cad-sats-tracker)" };
const OPTS = { headers: UA, cache: "no-store" } as const; // never serve a cached upstream body: Next's data cache is stale-while-revalidate and can hand back old quotes on serverless

async function kraken(): Promise<Quote> {
  const r = await fetch("https://api.kraken.com/0/public/Ticker?pair=XBTCAD", OPTS);
  const j = await r.json();
  const t = j.result?.XXBTZCAD;
  if (!t) throw new Error("kraken: bad payload");
  return { bid: +t.b[0], ask: +t.a[0], last: +t.c[0], fetchedAt: new Date().toISOString() };
}

async function ndax(): Promise<Quote> {
  const r = await fetch("https://core.ndax.io/v1/ticker", OPTS);
  const j = await r.json();
  const t = j.BTC_CAD;
  if (!t) throw new Error("ndax: bad payload");
  return { bid: +t.highestBid, ask: +t.lowestAsk, last: +t.last, fetchedAt: new Date().toISOString() };
}

async function bullbitcoin(): Promise<Quote> {
  const body = (from: string, to: string) => JSON.stringify({ jsonrpc: "2.0", id: "1", method: "getUserRate", params: { element: { fromCurrency: from, toCurrency: to } } });
  const call = async (from: string, to: string) => {
    const r = await fetch("https://www.bullbitcoin.com/api/price", { method: "POST", headers: { ...UA, "content-type": "application/json" }, body: body(from, to), cache: "no-store" });
    const j = await r.json();
    const el = j.result?.element;
    if (!el?.price) throw new Error("bullbitcoin: bad payload");
    return el.price / Math.pow(10, el.precision ?? 2);
  };
  const [buy, sell] = await Promise.all([call("CAD", "BTC"), call("BTC", "CAD")]);
  return { bid: sell, ask: buy, fetchedAt: new Date().toISOString() };
}

async function coinbase(): Promise<Quote> {
  const r = await fetch("https://api.coinbase.com/v2/prices/BTC-CAD/spot", OPTS);
  const j = await r.json();
  const p = +j.data?.amount;
  if (!p) throw new Error("coinbase: bad payload");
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

async function loadPrices(): Promise<Prices> {
  const quotes: Record<string, Quote> = {};
  const results = await Promise.allSettled(Object.entries(SOURCES).map(async ([k, fn]) => [k, await fn()] as const));
  for (const r of results) if (r.status === "fulfilled") quotes[r.value[0]] = r.value[1];

  const missing = Object.keys(SOURCES).filter((k) => !quotes[k]);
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
        await logError("prices", `feeds failed: ${missing.join(",")}`);
      }
    } catch (e) {
      await logError("prices:snapshot", e);
    }
  }

  // Reference mid-market = median of order-book mids (Kraken, NDAX) and Coinbase spot.
  const mids: number[] = [];
  for (const k of ["kraken", "ndax"]) if (quotes[k]) mids.push((quotes[k].bid + quotes[k].ask) / 2);
  if (quotes.coinbase) mids.push(quotes.coinbase.last ?? quotes.coinbase.ask);
  return { mid: mids.length ? median(mids) : null, quotes, fetchedAt: new Date().toISOString() };
}
