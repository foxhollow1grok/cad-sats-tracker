// Curated head-to-head comparison pages (/compare/[pair]).
// To add a pair later: append one entry to COMPARISONS. The slug order below IS the canonical
// order; the reversed URL 308-redirects to it. Keep the copy factual and based on data/entries.json.

export interface ComparisonFaq { q: string; a: string }

export interface Comparison {
  /** Canonical slug, "a-vs-b". */
  slug: string;
  a: string; // entries.slug
  b: string; // entries.slug
  /** Short display names used in headings and link text. */
  aShort: string;
  bShort: string;
  title: string;
  description: string;
  intro: string;
  bestForA: string;
  bestForB: string;
  faq: ComparisonFaq[];
}

export const CHEAPEST_PATH = "/cheapest-way-to-buy-bitcoin-canada";

export const COMPARISONS: Comparison[] = [
  {
    slug: "ndax-vs-kraken-pro",
    a: "ndax", b: "kraken-pro", aShort: "NDAX", bShort: "Kraken Pro",
    title: "NDAX vs Kraken Pro: live cost to buy bitcoin in Canada",
    description: "NDAX vs Kraken Pro in Canada, compared live: sats per C$100 and C$1,000 after fees, a year of weekly buys, trading and withdrawal fees, and who each is best for.",
    intro: "Both are real order books where you place the trade yourself, so the cost comes down to the live ask price plus the trading fee. NDAX charges a flat 0.20%. Kraken Pro charges 0.80% for orders that fill right away at its starting tier (0.40% for limit orders that rest on the book), and less at higher volume.",
    bestForA: "Canadians who want the lowest flat fee on market orders, free Interac deposits, and a Calgary-based exchange.",
    bestForB: "People who place limit orders (0.40% maker fee), trade enough volume to reach lower tiers, or already use Kraken.",
    faq: [
      { q: "Is NDAX or Kraken Pro cheaper for buying bitcoin in Canada?", a: "On market orders, NDAX is usually cheaper because its flat 0.20% fee is lower than Kraken Pro's 0.80% starting taker fee. The live table above shows exactly how many sats each gets you right now, including the order-book price." },
      { q: "Does Kraken Pro get cheaper if I use limit orders?", a: "Yes. Kraken Pro's starting maker fee for limit orders that rest on the book is 0.40%, half its 0.80% taker fee. We rank Kraken Pro using the 0.80% taker fee, so a patient limit order can do better than the number shown." },
      { q: "Can I withdraw bitcoin to my own wallet from both?", a: "Yes. NDAX lets you pick a Bitcoin withdrawal speed: Flex is free (within 12 hours), Standard is 0.00007 BTC, Express is 0.00014 BTC. Kraken charges 0.000015 BTC per bitcoin withdrawal. Withdrawal fees aren't included in the sats numbers." },
    ],
  },
  {
    slug: "ndax-vs-shakepay",
    a: "ndax", b: "shakepay", aShort: "NDAX", bShort: "Shakepay",
    title: "NDAX vs Shakepay: which gets you more bitcoin in Canada?",
    description: "NDAX vs Shakepay compared live: sats per C$100 and C$1,000, one-time buys vs weekly recurring buys over a year, fees, withdrawals and who each app is best for.",
    intro: "NDAX is an order-book exchange with a flat 0.20% fee. Shakepay is a simple app with no commission, but its price includes a spread of 0.5% to 2.0% (we use the top of that range). The twist: Shakepay's bitcoin recurring buys drop to a $0 spread after the first week, which changes the answer for weekly buyers.",
    bestForA: "One-time buys and anyone happy to place an order on an exchange to keep fees near 0.20%.",
    bestForB: "Weekly or daily recurring buyers, who pay $0 spread after the first week, and people who want the simplest possible app.",
    faq: [
      { q: "Is NDAX cheaper than Shakepay?", a: "For a one-time buy, usually yes: NDAX's 0.20% fee is well below Shakepay's spread. For weekly recurring buys, Shakepay's $0 spread after the first week can make it cheaper over a year. The tables above show both, live." },
      { q: "Why can Shakepay win for weekly buys?", a: "Shakepay charges a spread on the first recurring buy, then $0 spread on bitcoin recurring buys from day 8. Over 52 weekly buys, that pulls its yearly cost down sharply." },
      { q: "Are bitcoin withdrawals free on Shakepay?", a: "Shakepay withdrawals at normal speed (about 12 hours) are free; fast withdrawals cost a network fee. On NDAX, Flex withdrawals are free (within 12 hours), Standard is 0.00007 BTC and Express is 0.00014 BTC." },
    ],
  },
  {
    slug: "shakepay-vs-newton",
    a: "shakepay", b: "newton", aShort: "Shakepay", bShort: "Newton",
    title: "Shakepay vs Newton: live fees and sats compared (Canada)",
    description: "Shakepay vs Newton compared live: sats per C$100 and C$1,000, weekly recurring buys over a year, spreads, fees, bitcoin withdrawals and who each Canadian app is best for.",
    intro: "Both are popular Canadian apps for simple buys. Shakepay has no commission but builds a 0.5% to 2.0% spread into the price (we use the top of the range), with $0 spread on bitcoin recurring buys after the first week. Newton charges an explicit trading fee of 1.00% to 1.15% for BTC (we use 1.15%).",
    bestForA: "People stacking bitcoin every week or day, thanks to $0-spread recurring buys after the first week.",
    bestForB: "One-time buyers who prefer a clear, explicit fee, and people who like Newton's free nightly withdrawal lane.",
    faq: [
      { q: "Is Shakepay or Newton cheaper?", a: "It depends on how you buy. For one-time buys, Newton's 1.15% fee is usually below the top of Shakepay's spread range. For weekly recurring buys, Shakepay's $0 spread after the first week usually wins. Check the live tables above." },
      { q: "Does Shakepay really have $0 fees?", a: "Shakepay has no commission, but the price you pay includes a spread of 0.5% to 2.0% over its benchmark. Bitcoin recurring buys get $0 spread starting on day 8." },
      { q: "Which is better for moving bitcoin to my own wallet?", a: "Both let you withdraw to your own wallet. Newton's Free Lane covers the network fee and is processed nightly; Shakepay withdrawals at normal speed are free." },
    ],
  },
  {
    slug: "wealthsimple-vs-shakepay",
    a: "wealthsimple", b: "shakepay", aShort: "Wealthsimple", bShort: "Shakepay",
    title: "Wealthsimple vs Shakepay: bitcoin fees compared live (Canada)",
    description: "Wealthsimple Crypto vs Shakepay compared live: sats per C$100 and C$1,000, weekly buys over a year, fees and spreads, withdrawals and who each Canadian app is best for.",
    intro: "Wealthsimple Crypto charges a flat 0.5% trading fee plus a spread it doesn't publish (we use the 1% spread from its own fee-schedule example), plus a $1 surcharge on orders under $100. Shakepay has no commission but a 0.5% to 2.0% spread (we use the top), and $0 spread on bitcoin recurring buys after the first week.",
    bestForA: "People who already invest with Wealthsimple, and anyone who places limit orders, which skip the spread.",
    bestForB: "Weekly recurring buyers after the $0-spread recurring rate kicks in, and people who want free Interac deposits and withdrawals.",
    faq: [
      { q: "Is Wealthsimple or Shakepay cheaper for bitcoin?", a: "For one-time market orders the two are often close, because both carry a spread on top of any fee. For weekly recurring buys, Shakepay's $0 spread after the first week usually makes it cheaper over a year. The live tables above show current numbers." },
      { q: "How does Wealthsimple charge for crypto?", a: "A flat 0.5% trading fee plus a spread on market orders that Wealthsimple doesn't publish, and a $1 surcharge on orders under $100. Limit orders have no spread." },
      { q: "Can I hold a bitcoin ETF instead?", a: "Yes. Wealthsimple Trade has $0 commissions on Canadian bitcoin ETFs, which can be held in a TFSA or RRSP. ETFs can't be withdrawn to your own wallet, and you pay the ETF's MER every year." },
    ],
  },
  {
    slug: "bull-bitcoin-vs-ndax",
    a: "bull-bitcoin", b: "ndax", aShort: "Bull Bitcoin", bShort: "NDAX",
    title: "Bull Bitcoin vs NDAX: live cost to buy bitcoin in Canada",
    description: "Bull Bitcoin vs NDAX compared live: sats per C$100 and C$1,000 after spread and fees, a year of weekly buys, withdrawals to your own wallet, and who each is best for.",
    intro: "Bull Bitcoin is bitcoin-only and non-custodial: coins go straight to your own wallet, and the cost is the spread in its live posted buy price. NDAX is a custodial order-book exchange with a flat 0.20% fee, where you withdraw to your own wallet yourself.",
    bestForA: "People who want bitcoin sent straight to their own wallet on every buy, without leaving coins on an exchange.",
    bestForB: "People focused on the lowest cost per sat who are comfortable placing an order and withdrawing later.",
    faq: [
      { q: "Is Bull Bitcoin or NDAX cheaper?", a: "NDAX is usually cheaper per sat because its 0.20% fee is lower than the spread built into Bull Bitcoin's buy price. The live tables above show the current gap in sats." },
      { q: "Does Bull Bitcoin hold my bitcoin?", a: "No. Bull Bitcoin is non-custodial, so each purchase is paid out to your own wallet. It charges no trading fee; the cost is in the spread." },
      { q: "Are Bull Bitcoin payouts free?", a: "Standard on-chain payouts are free (express costs the priority network fee), and Lightning and Liquid payouts are free. On NDAX, Flex withdrawals are free (within 12 hours), Standard is 0.00007 BTC and Express is 0.00014 BTC, and Lightning withdrawals are 0.1%." },
    ],
  },
];

export const comparePath = (slug: string) => "/compare/" + slug;

export function getComparison(slug: string): Comparison | undefined {
  return COMPARISONS.find((c) => c.slug === slug);
}

export type PairResolution =
  | { kind: "ok"; comparison: Comparison }
  | { kind: "redirect"; to: string }
  | { kind: "missing" };

/** Canonical pair -> ok; reversed pair (or wrong case) -> redirect to canonical; anything else -> missing. */
export function resolvePair(pair: string): PairResolution {
  const p = pair.toLowerCase();
  const direct = getComparison(p);
  if (direct) return pair === p ? { kind: "ok", comparison: direct } : { kind: "redirect", to: comparePath(p) };
  const parts = p.split("-vs-");
  if (parts.length === 2 && parts[0] && parts[1]) {
    const c = getComparison(parts[1] + "-vs-" + parts[0]);
    if (c) return { kind: "redirect", to: comparePath(c.slug) };
  }
  return { kind: "missing" };
}

export interface RelatedComparison { comparison: Comparison; otherSlug: string; otherShort: string; selfShort: string }

/** Comparisons that include a platform, for "Compare X vs Y" links on platform pages. */
export function comparisonsFor(slug: string): RelatedComparison[] {
  return COMPARISONS.filter((c) => c.a === slug || c.b === slug).map((c) =>
    c.a === slug
      ? { comparison: c, otherSlug: c.b, otherShort: c.bShort, selfShort: c.aShort }
      : { comparison: c, otherSlug: c.a, otherShort: c.aShort, selfShort: c.bShort },
  );
}
