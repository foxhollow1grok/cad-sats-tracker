import type { Metadata } from "next";
import Link from "next/link";
import { getEntries } from "@/lib/entries";
import { getPrices } from "@/lib/prices";
import { compute, rankAll, rankBySats, fmtCad, fmtPct, fmtSats } from "@/lib/pricing";
import { COMPARISONS, CHEAPEST_PATH, comparePath } from "@/lib/comparisons";
import { breadcrumbLd, datasetLd, faqLd, graphLd, type Faq } from "@/lib/jsonld";
import { pageOg } from "@/lib/og";
import { logError } from "@/lib/db";
import { Breadcrumbs, FaqSection, JsonLd } from "@/components/Seo";
import SatsTable from "@/components/SatsTable";
import SignupForm from "@/components/SignupForm";

export const dynamic = "force-dynamic";

const TITLE = "Cheapest way to buy Bitcoin in Canada (live fees & spreads)";
const DESCRIPTION = "The cheapest way to buy bitcoin in Canada right now, live: how many sats C$100, C$1,000 and C$10,000 get you on each Canadian platform after fees and spreads, plus weekly buys and ETFs.";

export const metadata: Metadata = {
  title: { absolute: TITLE + " | Satsquatch" },
  description: DESCRIPTION,
  alternates: { canonical: CHEAPEST_PATH },
  ...pageOg(TITLE, DESCRIPTION, CHEAPEST_PATH),
};

function torontoTime(iso: string) {
  return new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit", month: "short", day: "numeric" }) + " ET";
}

const CRUMBS = [{ name: "Home", path: "/" }, { name: "Cheapest way to buy bitcoin in Canada", path: CHEAPEST_PATH }];

export default async function Page() {
  let entries, prices;
  try {
    [entries, prices] = await Promise.all([getEntries(), getPrices()]);
  } catch (e) {
    await logError("cheapest", e);
    return <div className="card"><h1>{TITLE}</h1><p>We couldn&apos;t load the latest data. Refresh in a moment.</p></div>;
  }

  const r100 = rankBySats(entries, prices, 100);
  const r1000 = rankBySats(entries, prices, 1000);
  const r10000 = rankBySats(entries, prices, 10000);
  const weekly = rankAll(entries, prices, 100, "weekly");
  const weeklyCoins = weekly.ranked.filter((r) => r.entry.kind === "exchange" || r.entry.kind === "app");
  const best = r100.ranked[0];
  const bestWeekly = weeklyCoins[0];
  const etfs = entries.filter((e) => e.kind === "etf").sort((a, b) => (a.mer_pct ?? 99) - (b.mer_pct ?? 99));
  const cheapestEtf = etfs[0];
  const bestEtfYear = cheapestEtf ? compute(cheapestEtf, prices, 100, "weekly") : null;
  const lastVerified = entries.reduce((m, e) => (e.last_verified > m ? e.last_verified : m), "");

  const faqs: Faq[] = [
    {
      q: "What is the cheapest way to buy bitcoin in Canada right now?",
      a: best
        ? "Right now, " + best.entry.name + " gets you the most bitcoin for a one-time C$100 buy: " + fmtSats(best.sats) + " sats, an all-in cost of about " + fmtPct(best.costPct) + " vs the market price. The ranking can change as prices and fees move, so check the live tables on this page."
        : "It depends on live prices and each platform's fees. Check the live tables on this page for the current ranking.",
    },
    {
      q: "Is the cheapest platform the same if I buy every week?",
      a: bestWeekly
        ? "Not always. For C$100 every week over a year, " + bestWeekly.entry.name + " currently has the lowest total fees and spreads. Some apps, like Shakepay, drop their spread on recurring buys, which can change the winner."
        : "Not always. Some apps drop their spread on recurring buys, which can change the winner for weekly buyers.",
    },
    {
      q: "Are \"zero fee\" apps really free?",
      a: "Usually not. Apps that advertise no commission often build a spread into the price, sometimes 1% to 2%. We count the spread as a cost. If a platform doesn't publish its spread, we don't guess and list it separately.",
    },
    {
      q: "Is a bitcoin ETF cheaper than buying bitcoin on an exchange?",
      a: (cheapestEtf ? "The lowest-cost Canadian spot bitcoin ETF here, " + cheapestEtf.name.replace(/\s*\(.*\)$/, "") + ", charges " + cheapestEtf.mer_pct?.toFixed(2) + "% a year. " : "") +
        "ETFs cost nothing extra to buy at a $0-commission broker and can sit in a TFSA or RRSP, but you pay the MER every year and can't move coins to your own wallet. Order-book exchanges like NDAX can cost less over time if you want to hold real bitcoin.",
    },
    {
      q: "How does Satsquatch work out these numbers?",
      a: "For NDAX, Kraken Pro and Bull Bitcoin we use their live public prices. For other platforms we apply their published fees and spreads to the market price, using the top of a published range. Deposit and withdrawal fees aren't included in the sats number.",
    },
  ];

  const ld = graphLd([
    datasetLd({
      path: CHEAPEST_PATH,
      name: "Cheapest way to buy bitcoin in Canada: live sats per CAD by platform",
      description: "Live comparison of how many sats C$100, C$1,000 and C$10,000 buy on Canadian bitcoin platforms and ETFs, after fees and spreads.",
      modified: prices.fetchedAt,
    }),
    breadcrumbLd(CRUMBS),
    faqLd(faqs),
  ]);

  return (
    <>
      <JsonLd data={ld} />
      <Breadcrumbs crumbs={CRUMBS} />
      <section className="hero">
        <h1>{TITLE}</h1>
        <p>
          {best ? <>Right now, the cheapest way to buy bitcoin in Canada for a one-time C$100 buy is <strong>{best.entry.name}</strong>, which gets you <strong>{fmtSats(best.sats)} sats</strong> after fees and spreads.</> : <>Live ranking of Canadian bitcoin platforms by how many sats your dollars actually buy.</>}
          {bestWeekly && best && bestWeekly.entry.slug !== best.entry.slug ? <> If you buy every week, <strong>{bestWeekly.entry.name}</strong> currently costs least over a year.</> : null}
        </p>
        {prices.mid && <span className="pricechip"><span>1 BTC ≈ {fmtCad(prices.mid, 0)}</span><span className="upd">· updated {torontoTime(prices.fetchedAt)}</span></span>}
      </section>

      <div className="grid2">
        <div>
          <section className="card" style={{ padding: "6px 10px 12px" }}>
            <h2 style={{ margin: "8px 6px" }}>C$100 one-time buy: sats per platform</h2>
            <SatsTable ranked={r100.ranked} amount={100} />
          </section>

          <section className="card" style={{ padding: "6px 10px 12px" }}>
            <h2 style={{ margin: "8px 6px" }}>C$1,000 one-time buy</h2>
            <SatsTable ranked={r1000.ranked} amount={"1,000"} />
          </section>

          <section className="card" style={{ padding: "6px 10px 12px" }}>
            <h2 style={{ margin: "8px 6px" }}>C$10,000 one-time buy</h2>
            <SatsTable ranked={r10000.ranked} amount={"10,000"} />
            <p className="small muted" style={{ margin: "8px 6px 0" }}>Large orders can move the order-book price (slippage), so check the final quote before you buy.</p>
          </section>

          {r100.unranked.length > 0 && (
            <section className="card">
              <h2 style={{ marginTop: 0 }}>Platforms we can&apos;t rank (spread not published)</h2>
              <p className="small muted">These platforms build a spread into the price but don&apos;t say how big it is, so we won&apos;t guess. Compare their quote to the tables above.</p>
              <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                {r100.unranked.map((r) => (
                  <li key={r.entry.slug}><Link href={"/platforms/" + r.entry.slug}>{r.entry.name}</Link>: {r.basis}</li>
                ))}
              </ul>
            </section>
          )}

          <section className="card">
            <h2 style={{ marginTop: 0 }}>Buying every week? C$100/week over a year</h2>
            <p className="small muted">C$100 every week is C$5,200 a year. &ldquo;Fees / yr&rdquo; is what you lose to fees and spreads over 52 buys. Try your own amount in the <Link href="/calculator">calculator</Link>.</p>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Scrollable table"><table className="table">
              <thead><tr><th className="rank">#</th><th>Platform</th><th className="num">Sats per C$100</th><th className="num">Fees / yr</th></tr></thead>
              <tbody>
                {weeklyCoins.map((r, i) => (
                  <tr key={r.entry.slug} className={i === 0 ? "best" : ""}>
                    <td className="rank">{i + 1}</td>
                    <td><Link className="pname" href={"/platforms/" + r.entry.slug}>{r.entry.name}</Link>{i === 0 && <span className="badge best">Best</span>}<span className="basis">{r.basis}</span></td>
                    <td className="num"><span className="sats">{fmtSats(r.sats)}</span></td>
                    <td className="num">{fmtCad(r.yearlyCad)}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </section>

          <section className="card">
            <h2 style={{ marginTop: 0 }}>Bitcoin ETF vs exchange</h2>
            <p className="small">
              Bitcoin ETFs cost nothing extra to buy at a $0-commission broker and can be held in a TFSA or RRSP, but you pay the MER every year and can&apos;t withdraw coins to your own wallet.
              {cheapestEtf && <> The cheapest ETF here is <Link href={"/platforms/" + cheapestEtf.slug}>{cheapestEtf.name.replace(/\s*\(.*\)$/, "")}</Link> at {cheapestEtf.mer_pct?.toFixed(2)}% a year{bestEtfYear && bestEtfYear.yearlyCad !== null ? <>, about {fmtCad(bestEtfYear.yearlyCad)} in MER over a year of C$100 weekly buys</> : null}.</>}
              {bestWeekly && <> For comparison, the cheapest weekly exchange or app option right now, <Link href={"/platforms/" + bestWeekly.entry.slug}>{bestWeekly.entry.name}</Link>, costs about {fmtCad(bestWeekly.yearlyCad)} a year in fees and spreads on the same schedule, and lets you hold real bitcoin.</>}
            </p>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Scrollable table"><table className="table">
              <thead><tr><th>ETF</th><th className="num">MER / yr</th><th className="num">On C$100 / yr</th></tr></thead>
              <tbody>
                {etfs.map((e) => (
                  <tr key={e.slug}>
                    <td><Link className="pname" href={"/platforms/" + e.slug}>{e.ticker}</Link><span className="basis">{e.name.replace(/\s*\(.*\)$/, "")}</span></td>
                    <td className="num">{e.mer_pct?.toFixed(2)}%</td>
                    <td className="num">{fmtCad(e.mer_pct ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </section>

          <section className="card">
            <h2 style={{ marginTop: 0 }}>Head-to-head comparisons</h2>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {COMPARISONS.map((c) => (
                <li key={c.slug}><Link href={comparePath(c.slug)}>{c.aShort} vs {c.bShort}</Link></li>
              ))}
            </ul>
            <p className="small" style={{ marginBottom: 0 }}>Or browse <Link href="/platforms">every way to buy bitcoin in Canada</Link>, or read <Link href="/methodology">how we calculate</Link>.</p>
          </section>

          <FaqSection faqs={faqs} />
        </div>

        <aside>
          <SignupForm source="cheapest" />
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Try your own amount</h2>
            <p className="small muted">Pick any CAD amount, one-time or weekly, and see which platform or ETF costs least.</p>
            <Link className="btn" href="/calculator">Open the calculator</Link>
          </div>
          <div className="note">
            <strong>Not financial advice.</strong> &ldquo;Live&rdquo; rows use the platform&apos;s own public price feed. &ldquo;Est.&rdquo; rows apply published fees to the market price. Fee data last verified <strong>{lastVerified}</strong>.
          </div>
        </aside>
      </div>
    </>
  );
}
