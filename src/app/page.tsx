import Link from "next/link";
import { getEntries } from "@/lib/entries";
import { getPrices } from "@/lib/prices";
import { rankBySats, fmtCad, fmtSats } from "@/lib/pricing";
import SatsTable from "@/components/SatsTable";
import SignupForm from "@/components/SignupForm";
import { logError } from "@/lib/db";
import { datasetLd, graphLd, organizationLd, webSiteLd } from "@/lib/jsonld";
import { JsonLd } from "@/components/Seo";
import { COMPARISONS, CHEAPEST_PATH, comparePath } from "@/lib/comparisons";

export const dynamic = "force-dynamic";

function torontoTime(iso: string) {
  return new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit", month: "short", day: "numeric" }) + " ET";
}

export default async function Home() {
  let entries, prices;
  try {
    [entries, prices] = await Promise.all([getEntries(), getPrices()]);
  } catch (e) {
    await logError("home", e);
    return <div className="card"><h1>Back in a minute</h1><p>We couldn&apos;t load the latest data. Refresh in a moment.</p></div>;
  }
  const AMOUNT = 100;
  const { ranked, unranked } = rankBySats(entries, prices, AMOUNT);
  const etfs = entries.filter((e) => e.kind === "etf").sort((a, b) => (a.mer_pct ?? 99) - (b.mer_pct ?? 99));
  const lastVerified = entries.reduce((m, e) => (e.last_verified > m ? e.last_verified : m), "");
  const best = ranked[0];

  const ld = graphLd([
    organizationLd(),
    webSiteLd(),
    datasetLd({
      path: "/",
      name: "Satsquatch: live sats per C$100 on Canadian bitcoin platforms and ETFs",
      description: "Live comparison of how many sats C$100 buys on Canadian bitcoin exchanges, apps and ETFs, after fees and spreads.",
      modified: prices.fetchedAt,
    }),
  ]);

  return (
    <>
      <JsonLd data={ld} />
      <section className="hero">
        <p className="eyebrow">Canadian bitcoin field guide · The hunt</p>
        <h1>How many sats does C$100 get you right now?</h1>
        <p className="tagline">Track down the cheapest bitcoin in Canada.</p>
        <p>Live from Canadian platforms, with fees and spreads included.{best ? <> Right now <strong>{best.entry.name}</strong> gets you the most: <strong>{fmtSats(best.sats)} sats</strong>.</> : null}</p>
        {prices.mid && <span className="pricechip"><span>1 BTC ≈ {fmtCad(prices.mid, 0)}</span><span className="upd">· updated {torontoTime(prices.fetchedAt)}</span></span>}
      </section>

      {best && (
        <div className="hunt-strip">
          <span className="k">◉ Tracked down</span>
          <span>Most sats for C$100 right now: <b>{best.entry.name}</b> · <b>{fmtSats(best.sats)} sats</b></span>
        </div>
      )}

      <div className="grid2">
        <div>
          <div className="card" style={{ padding: "6px 10px" }}>
            <SatsTable ranked={ranked} amount={AMOUNT} badgeHint />
          </div>

          {unranked.length > 0 && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Can&apos;t rank these (spread not published)</h2>
              <p className="small muted">These platforms build a spread into the price but don&apos;t say how big it is, so we won&apos;t guess. Compare their quote to the table above before you buy.</p>
              <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                {unranked.map((r) => (
                  <li key={r.entry.slug}><Link href={`/platforms/${r.entry.slug}`}>{r.entry.name}</Link>: {r.basis}{r.satsUpperBound ? <> (at most {fmtSats(r.satsUpperBound)} sats)</> : null}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Prefer an ETF? (TFSA / RRSP)</h2>
            <p className="small muted">Bitcoin ETFs cost nothing extra to buy at a $0-commission broker, but you pay the MER every year and can&apos;t move coins to your own wallet.</p>
            <table className="table">
              <thead><tr><th>ETF</th><th className="num">MER / yr</th><th className="num">On C$100 / yr</th></tr></thead>
              <tbody>
                {etfs.map((e) => (
                  <tr key={e.slug}>
                    <td><Link className="pname" href={`/platforms/${e.slug}`}>{e.ticker}</Link><span className="basis">{e.name.replace(/\s*\(.*\)$/, "")}</span></td>
                    <td className="num">{e.mer_pct?.toFixed(2)}%</td>
                    <td className="num">{fmtCad(e.mer_pct ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <aside>
          <SignupForm source="home" />
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Buying every week?</h2>
            <p className="small muted">Some apps charge less on recurring buys. Shakepay drops its spread to $0 on bitcoin recurring buys after the first week. See what a year of weekly buys costs on each platform.</p>
            <Link className="btn" href="/calculator">Open the calculator</Link>
          </div>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Find the cheapest way to buy</h2>
            <p className="small muted">See the live ranking for C$100, C$1,000 and C$10,000 buys, weekly buys and ETFs on our <Link href={CHEAPEST_PATH}>cheapest way to buy bitcoin in Canada</Link> page, or compare head-to-head:</p>
            <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
              {COMPARISONS.map((c) => <li key={c.slug}><Link href={comparePath(c.slug)}>{c.aShort} vs {c.bShort}</Link></li>)}
            </ul>
          </div>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Fee changed?</h2>
            <p className="small muted">Spotted a new fee, promo or spread? Tell us and we&apos;ll verify it against the provider&apos;s page.</p>
            <Link className="btn secondary" href="/report">Report a fee change</Link>
          </div>
          <div className="note">
            <strong>Not financial advice.</strong> &ldquo;Live&rdquo; rows use the platform&apos;s own public price feed. &ldquo;Est.&rdquo; rows apply the platform&apos;s published fees to the market price. Fee data last verified <strong>{lastVerified}</strong>. <Link href="/methodology">How we calculate</Link>.
          </div>
        </aside>
      </div>
    </>
  );
}
