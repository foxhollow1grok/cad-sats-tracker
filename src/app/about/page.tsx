import type { Metadata } from "next";
import Link from "next/link";
import { pageOg } from "@/lib/og";

const TITLE = "About Satsquatch";
const DESCRIPTION =
  "About Satsquatch: an independent Canadian site comparing how many sats you really get for your dollars on each bitcoin platform, after fees and spreads.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/about" },
  ...pageOg(TITLE, DESCRIPTION, "/about"),
};

export default function Page() {
  return (
    <div className="prose">
      <section className="hero">
        <h1>About Satsquatch</h1>
        <p>Satsquatch hunts down the cheapest sats in Canada, so you don&apos;t have to.</p>
      </section>
      <div className="card">
        <h2>What Satsquatch is</h2>
        <p>
          Satsquatch (<Link href="/">satsquatch.ca</Link>) is a free, independent comparison site for people buying bitcoin in Canada. Every platform advertises low fees, but the real cost is often hidden in the spread: the gap between the market price and the price you actually pay. Satsquatch answers one practical question: for C$100, or any amount in Canadian dollars, how many sats (1 sat = 0.00000001 BTC) do you actually receive on each exchange, app, and Canadian spot bitcoin ETF after trading fees and spreads?
        </p>

        <h2>How it works</h2>
        <p>
          We pull live public prices from NDAX, Kraken, Bull Bitcoin, and Coinbase, and combine them with each platform&apos;s published fee and spread schedule. Platforms with their own public price feed are marked <strong>Live</strong>; others are marked <strong>Est.</strong> because we estimate from their published fees. Platforms that don&apos;t publish a spread are listed separately instead of guessed. The full rules are on the <Link href="/methodology">How we calculate</Link> page.
        </p>

        <h2>Independence</h2>
        <p>
          Rankings are based only on cost. Some outbound links may become referral links that pay us a commission, and sponsors can buy a clearly labelled sponsor spot, but neither ever changes the order of the rankings. Satsquatch is not affiliated with any exchange, and nothing on the site is financial advice.
        </p>

        <h2>Made in Canada</h2>
        <p>
          Satsquatch is an independent project based in Ontario, Canada. If you spot a fee change, a mistake, or a platform we should add, please <Link href="/report">report it</Link>. For anything else, see the <Link href="/contact">contact page</Link>. You can also get the weekly summary in the free <Link href="/">Monday report</Link>.
        </p>
      </div>
    </div>
  );
}
