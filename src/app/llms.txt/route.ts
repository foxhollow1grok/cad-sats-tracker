// /llms.txt: a plain-text summary of Satsquatch for AI search engines and answer engines.
// Served as text/plain. Static; canonical URLs are always on https://satsquatch.ca.
import { COMPARISONS, comparePath } from "@/lib/comparisons";

export const dynamic = "force-static";

const BASE = "https://satsquatch.ca";

export function GET() {
  const compares = COMPARISONS.map(
    (c) => `- [${c.aShort} vs ${c.bShort}](${BASE}${comparePath(c.slug)}): live head-to-head, sats for C$100 and C$1,000, a year of weekly buys, fees, funding and withdrawals.`
  ).join("\n");

  const body = `# Satsquatch

> Satsquatch (${BASE}) is a free, independent comparison site that shows how many sats (1 sat = 0.00000001 BTC) a Canadian actually gets for their Canadian dollars on each bitcoin platform, after trading fees and spreads. It ranks exchanges, apps and Canadian spot bitcoin ETFs by real all-in cost in CAD.

## What it does

- Live ranking: for C$100, C$1,000, C$10,000 or any amount, how many sats each platform delivers right now.
- Live prices: NDAX and Kraken Pro use the lowest ask on their public order books plus their published trading fee; Bull Bitcoin uses its live public buy price, which already includes its spread.
- Estimated rows: platforms without a public price feed are estimated from their published fee and spread schedules applied to the market price. When a platform publishes a range, the top of the normal range is used.
- Market price: the median of the NDAX and Kraken BTC/CAD order-book mids and Coinbase BTC/CAD spot.
- Not ranked: platforms that do not publish their spread are listed separately rather than guessed.
- ETFs: Canadian spot bitcoin ETFs are compared by MER (yearly cost), assuming a $0-commission broker.
- Not included in the sats number: deposit and withdrawal fees (listed on each platform page).
- Not financial advice. Some outbound links may become referral links; that never changes the ranking.

## Update cadence

- Live order-book and quote prices refresh about every minute; the homepage and comparison pages are rendered on each request with current prices.
- Published fee and spread data is re-checked regularly; each platform page shows its "last verified" date.

## Key pages

- [Home: live sats-per-C$100 ranking](${BASE}/)
- [Cheapest way to buy bitcoin in Canada](${BASE}/cheapest-way-to-buy-bitcoin-canada): live rankings for C$100, C$1,000 and C$10,000 one-time buys, weekly C$100 buys over a year, ETF vs exchange, FAQ.
- [Bitcoin fee calculator](${BASE}/calculator): sats and all-in cost for any CAD amount, one-time or recurring.
- [All platforms](${BASE}/platforms): directory of Canadian bitcoin exchanges, apps, ETFs and brokers.
- [Canadian bitcoin ETFs](${BASE}/platforms?type=etf): spot bitcoin ETFs filtered by MER.
- [Platform pages](${BASE}/platforms/ndax), e.g. /platforms/kraken-pro, /platforms/shakepay, /platforms/newton, /platforms/wealthsimple, /platforms/bull-bitcoin: fees, spreads, funding, withdrawal and custody details per platform.
- [How we calculate](${BASE}/methodology): full methodology.
- [Sitemap](${BASE}/sitemap.xml)

## Head-to-head comparisons

${compares}

## Citing Satsquatch

Satsquatch data is free to quote or chart with a link to ${BASE} as the source. Please include the date and time of the figures, since prices and rankings change.
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
