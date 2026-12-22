import type { Metadata } from "next";
import { pageOg } from "@/lib/og";
import Link from "next/link";

export const metadata: Metadata = { title: "How we calculate", description: "How Satsquatch turns live prices and published fees into sats per C$100: the market price, live vs estimated rows, unranked platforms, and ETFs.", alternates: { canonical: "/methodology" }, ...pageOg("How we calculate", "How Satsquatch turns live prices and published fees into sats per C$100: the market price, live vs estimated rows, unranked platforms, and ETFs.", "/methodology") };

export default function Page() {
  return (
    <div style={{ maxWidth: 720 }}>
      <section className="hero"><h1>How we calculate</h1><p>Plain-language rules, so you can check our work.</p></section>
      <div className="card">
        <h3>The market price</h3>
        <p>We take the middle of the NDAX and Kraken BTC/CAD order books and Coinbase&apos;s BTC/CAD spot price, and use the median. This is the &ldquo;fair&rdquo; price every cost is measured against. It refreshes about every minute.</p>
        <h3>Live rows</h3>
        <p><strong>NDAX</strong> and <strong>Kraken Pro</strong>: the live lowest ask on their public order book, plus their published trading fee (NDAX 0.20%, Kraken Pro starting-tier taker 0.80%). <strong>Bull Bitcoin</strong>: their live public buy price, which already includes their spread.</p>
        <h3>Estimated rows</h3>
        <p>For platforms without a public price feed, we apply their <em>published</em> fee and spread to the market price. When a platform publishes a range (like Shakepay&apos;s 0.5–2.0% target or Coinsquare&apos;s 0.5–1.85%), we use the <strong>top</strong> of the normal range. Wealthsimple doesn&apos;t publish its spread; we use the 1% spread from its own fee-schedule example and label it.</p>
        <h3>Not ranked</h3>
        <p>If a platform doesn&apos;t publish its spread at all, we don&apos;t guess. It&apos;s listed separately with what it does publish.</p>
        <h3>ETFs</h3>
        <p>ETFs show their MER (the yearly cost). In the calculator we assume a $0-commission broker and add the MER for a year. We ignore the ETF&apos;s own small bid/ask spread on the TSX.</p>
        <h3>What we leave out</h3>
        <p>Deposit and withdrawal fees aren&apos;t in the sats number (most Interac deposits are free); they&apos;re on each platform page. Promos only appear if we can link to the provider&apos;s own page.</p>
        <p className="small muted">Not financial advice. Spot a mistake? <Link href="/report">Report it</Link>.</p>
      </div>
    </div>
  );
}
