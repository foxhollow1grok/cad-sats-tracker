// Markdown representations for AI agents (content negotiation: Accept: text/markdown).
// Used by src/proxy.ts for the homepage and for 404 responses.
import { COMPARISONS, comparePath } from "./comparisons";

export const BASE = "https://satsquatch.ca";

/** True when the client explicitly asks for Markdown and prefers it over HTML. */
export function wantsMarkdown(accept: string | null): boolean {
  if (!accept) return false;
  const parts = accept.split(",").map((p) => {
    const [type, ...params] = p.trim().split(";");
    const q = params.map((x) => x.trim()).find((x) => x.startsWith("q="));
    return { type: type.trim().toLowerCase(), q: q ? Number(q.slice(2)) : 1 };
  });
  const md = parts.find((p) => p.type === "text/markdown" || p.type === "text/x-markdown");
  if (!md || !(md.q > 0)) return false;
  const html = parts.find((p) => p.type === "text/html");
  return !html || md.q >= html.q;
}

const compares = () =>
  COMPARISONS.map((c) => `- [${c.aShort} vs ${c.bShort}](${BASE}${comparePath(c.slug)})`).join("\n");

export function homeMarkdown(): string {
  return `# Satsquatch: track down the cheapest bitcoin in Canada

> Satsquatch (${BASE}) is a free, independent comparison site that shows how many sats (1 sat = 0.00000001 BTC) a Canadian actually gets for their Canadian dollars on each bitcoin platform, after trading fees and spreads.

## What it shows

- A live ranking of Canadian bitcoin exchanges and apps by sats received for C$100 (or any CAD amount).
- Live prices from NDAX, Kraken and Bull Bitcoin public feeds; other platforms are estimated from their published fees and spreads and labelled "Est.".
- Canadian spot bitcoin ETFs compared by MER (yearly cost), for TFSA and RRSP investors.
- Platforms that do not publish their spread are listed separately, not guessed.

## Key pages

- [Cheapest way to buy bitcoin in Canada](${BASE}/cheapest-way-to-buy-bitcoin-canada)
- [Bitcoin fee calculator](${BASE}/calculator)
- [All platforms](${BASE}/platforms)
- [Canadian bitcoin ETFs](${BASE}/platforms?type=etf)
- [How we calculate](${BASE}/methodology)
- [About Satsquatch](${BASE}/about)
- [Contact](${BASE}/contact)
- [Privacy policy](${BASE}/privacy)

## Head-to-head comparisons

${compares()}

## For agents

- Machine-readable overview and when-to-use guidance: [llms.txt](${BASE}/llms.txt)
- All pages: [sitemap.xml](${BASE}/sitemap.xml)
- JSON quotes from the tracked price feeds: [GET /api/prices](${BASE}/api/prices)

Satsquatch data is free to quote with a link to ${BASE} as the source, including the date and time. Not financial advice.
`;
}

export function notFoundMarkdown(pathname: string): string {
  const safe = pathname.replace(/[<>\`\n\r]/g, "").slice(0, 200);
  return `# 404 Not Found

The page \`${safe}\` does not exist on Satsquatch (${BASE}). It may have moved or the link may be mistyped.

## Where to go next

- [Home: live sats-per-C$100 ranking](${BASE}/)
- [All platforms](${BASE}/platforms)
- [Sitemap](${BASE}/sitemap.xml)
- [llms.txt: machine-readable overview for agents](${BASE}/llms.txt)
`;
}

export const MARKDOWN_HEADERS = {
  "content-type": "text/markdown; charset=utf-8",
  vary: "Accept",
} as const;
