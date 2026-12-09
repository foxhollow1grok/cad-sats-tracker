import type { Entry, Prices } from "./types";

export type Mode = "once" | "weekly";

export interface Result {
  entry: Entry;
  rankable: boolean;
  sats: number | null;        // sats received for `amount` (null if not computable)
  satsUpperBound?: number;    // for unpublished: best case before unknown spread
  costPct: number | null;     // all-in cost vs mid-market, %
  costCad: number | null;     // per purchase
  yearlyCad: number | null;   // fee drag over a year (weekly: 52 buys; once: one buy, plus MER for ETFs)
  basis: string;              // plain-language "how we got this number"
  live: boolean;
  estimate: boolean;
}

const SATS = 1e8;

export function compute(entry: Entry, prices: Prices, amount: number, mode: Mode, bestBrokerCommission = 0): Result {
  const mid = prices.mid;
  const base: Result = { entry, rankable: false, sats: null, costPct: null, costCad: null, yearlyCad: null, basis: "", live: false, estimate: false };
  if (!mid || amount <= 0) return { ...base, basis: "Live price unavailable right now." };
  const fair = (amount / mid) * SATS;
  const buysPerYear = mode === "weekly" ? 52 : 1;

  const finish = (sats: number, basis: string, opts: { live?: boolean; estimate?: boolean; extraYearly?: number } = {}): Result => {
    const costPct = (1 - sats / fair) * 100;
    const costCad = (amount * costPct) / 100;
    return { ...base, rankable: true, sats, costPct, costCad, yearlyCad: costCad * buysPerYear + (opts.extraYearly ?? 0), basis, live: !!opts.live, estimate: !!opts.estimate };
  };

  const fee = (entry.fee_pct ?? 0) / 100;
  const surcharge = entry.small_order_surcharge && amount < 100 ? entry.small_order_surcharge : 0;
  const net = Math.max(0, amount * (1 - fee) - surcharge);

  switch (entry.pricing_model) {
    case "orderbook_live": {
      const qt = entry.live_source ? prices.quotes[entry.live_source] : undefined;
      if (!qt) return { ...base, basis: "Live order book unavailable right now." };
      return finish((net / qt.ask) * SATS, `${entry.name} order-book ask + ${entry.fee_pct}% fee`, { live: !qt.stale });
    }
    case "quote_live": {
      const qt = entry.live_source ? prices.quotes[entry.live_source] : undefined;
      if (!qt) return { ...base, basis: "Live quote unavailable right now." };
      return finish((net / qt.ask) * SATS, `${entry.name} posted buy price (spread included)`, { live: !qt.stale });
    }
    case "orderbook_est": {
      // No public feed: use the average live ask of the other CAD order books as a proxy for this book's ask.
      const asks = ["ndax", "kraken"].map((k) => prices.quotes[k]?.ask).filter((x): x is number => !!x);
      const ask = asks.length ? asks.reduce((a, b) => a + b, 0) / asks.length : mid;
      return finish((net / ask) * SATS, `Typical CAD order-book ask + ${entry.fee_pct}% fee (no public live feed)`, { estimate: true });
    }
    case "fee_only":
      return finish((net / mid) * SATS, `Market price + ${entry.fee_pct}% fee`, { estimate: true });
    case "spread":
    case "spread_est": {
      const useRecurring = mode === "weekly" && entry.recurring_spread_pct !== null;
      const spread = (useRecurring ? entry.recurring_spread_pct! : entry.spread_pct ?? 0) / 100;
      const price = mid * (1 + spread);
      const parts = [`market price + ${(spread * 100).toFixed(2).replace(/\.?0+$/, "")}% spread`];
      if (fee) parts.push(`${entry.fee_pct}% fee`);
      if (surcharge) parts.push(`$${surcharge} small-order surcharge`);
      let basis = parts.join(" + ");
      if (useRecurring) {
        // First week's buy still pays the regular spread; the other 51 get the recurring rate.
        basis += ` (recurring rate; first week at ${entry.spread_pct}%)`;
        const firstPrice = mid * (1 + (entry.spread_pct ?? 0) / 100);
        const firstCost = amount - (net / firstPrice) * mid;
        const r = finish((net / price) * SATS, basis[0].toUpperCase() + basis.slice(1), { estimate: true });
        if (r.yearlyCad !== null && r.costCad !== null) r.yearlyCad = r.costCad * 51 + firstCost;
        return r;
      }
      else if (entry.pricing_model === "spread_est") basis += " (spread not published; using provider's own example)";
      else if (entry.spread_low_pct !== null) basis += ` (top of published ${entry.spread_low_pct}–${entry.spread_pct}% range)`;
      return finish((net / price) * SATS, basis[0].toUpperCase() + basis.slice(1), { estimate: true });
    }
    case "etf": {
      const commission = bestBrokerCommission;
      const sats = (Math.max(0, amount - commission) / mid) * SATS;
      const mer = (entry.mer_pct ?? 0) / 100;
      // Yearly MER on the money you put in during the year (weekly: average balance ≈ half the year's total).
      const invested = amount * buysPerYear;
      const merYearly = mode === "weekly" ? invested * mer * 0.5 : amount * mer;
      const r = finish(sats, `Bitcoin exposure at market price via a $${commission} broker, then ${entry.mer_pct}% MER per year`, { estimate: true, extraYearly: merYearly });
      return r;
    }
    case "unpublished": {
      const upper = (net / mid) * SATS;
      return { ...base, satsUpperBound: upper, basis: fee ? `${entry.fee_pct}% fee + a spread they don't publish` : "Spread not published", estimate: true };
    }
    default:
      return base;
  }
}

export function rankAll(entries: Entry[], prices: Prices, amount: number, mode: Mode) {
  const buyable = entries.filter((e) => e.kind !== "broker");
  const zeroBroker = entries.some((e) => e.kind === "broker" && (e.commission_cad ?? 1) === 0) ? 0 : 1;
  const results = buyable.map((e) => compute(e, prices, amount, mode, zeroBroker));
  const ranked = results.filter((r) => r.rankable).sort((a, b) => (b.yearlyCad !== null && a.yearlyCad !== null ? a.yearlyCad - b.yearlyCad : 0));
  const unranked = results.filter((r) => !r.rankable);
  return { ranked, unranked };
}

export function rankBySats(entries: Entry[], prices: Prices, amount: number) {
  const coins = entries.filter((e) => e.kind === "exchange" || e.kind === "app");
  const results = coins.map((e) => compute(e, prices, amount, "once"));
  return {
    ranked: results.filter((r) => r.rankable).sort((a, b) => (b.sats ?? 0) - (a.sats ?? 0)),
    unranked: results.filter((r) => !r.rankable),
  };
}

export const fmtSats = (n: number | null | undefined) => (n === null || n === undefined ? "—" : Math.round(n).toLocaleString("en-CA"));
export const fmtCad = (n: number | null | undefined, d = 2) =>
  n === null || n === undefined ? "—" : n.toLocaleString("en-CA", { style: "currency", currency: "CAD", minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtPct = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n.toFixed(2)}%`);
