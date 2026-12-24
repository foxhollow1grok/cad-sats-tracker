import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getEntries } from "@/lib/entries";
import { getPrices } from "@/lib/prices";
import { compute, fmtCad, fmtPct, fmtSats, type Result } from "@/lib/pricing";
import { COMPARISONS, CHEAPEST_PATH, comparePath, comparisonsFor, resolvePair, type Comparison } from "@/lib/comparisons";
import { breadcrumbLd, faqLd, graphLd } from "@/lib/jsonld";
import { pageOg } from "@/lib/og";
import { logError } from "@/lib/db";
import { Breadcrumbs, FaqSection, JsonLd } from "@/components/Seo";
import SignupForm from "@/components/SignupForm";
import type { Entry } from "@/lib/types";
import NuanceCallout from "@/components/NuanceCallout";
import Monogram from "@/components/Monogram";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

export function generateStaticParams() {
  return COMPARISONS.map((c) => ({ pair: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ pair: string }> }): Promise<Metadata> {
  const { pair } = await params;
  const res = resolvePair(pair);
  if (res.kind !== "ok") return { title: "Comparison", robots: { index: false } };
  const c = res.comparison;
  const path = comparePath(c.slug);
  return { title: c.title, description: c.description, alternates: { canonical: path }, ...pageOg(c.title, c.description, path) };
}

function torontoTime(iso: string) {
  return new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit", month: "short", day: "numeric" }) + " ET";
}

function satsCell(r: Result) {
  if (!r.rankable) return <><span className="sats">—</span><span className="basis">{r.basis}{r.satsUpperBound ? " (at most " + fmtSats(r.satsUpperBound) + " sats)" : ""}</span></>;
  return <><span className="sats">{fmtSats(r.sats)}</span> {r.live ? <span className="badge live">Live</span> : <span className="badge est">Est.</span>}<span className="basis">{fmtPct(r.costPct)} cost · {r.basis}</span></>;
}

function winner(a: Result, b: Result, key: "sats" | "yearlyCad"): "a" | "b" | "tie" | null {
  if (!a.rankable || !b.rankable) return null;
  if (key === "sats") {
    if (a.sats === null || b.sats === null) return null;
    if (Math.round(a.sats) === Math.round(b.sats)) return "tie";
    return a.sats > b.sats ? "a" : "b";
  }
  if (a.yearlyCad === null || b.yearlyCad === null) return null;
  if (Math.abs(a.yearlyCad - b.yearlyCad) < 0.005) return "tie";
  return a.yearlyCad < b.yearlyCad ? "a" : "b";
}

export default async function Page({ params }: { params: Promise<{ pair: string }> }) {
  const { pair } = await params;
  const res = resolvePair(pair);
  if (res.kind === "redirect") permanentRedirect(res.to);
  if (res.kind === "missing") notFound();
  const c: Comparison = res.comparison;

  let entries, prices;
  try {
    [entries, prices] = await Promise.all([getEntries(), getPrices()]);
  } catch (e) {
    await logError("compare", e);
    return <div className="card"><h1>{c.aShort} vs {c.bShort}</h1><p>We couldn&apos;t load the latest data. Refresh in a moment.</p></div>;
  }
  const ea: Entry | undefined = entries.find((e) => e.slug === c.a);
  const eb: Entry | undefined = entries.find((e) => e.slug === c.b);
  if (!ea || !eb) notFound();

  const a100 = compute(ea, prices, 100, "once"), b100 = compute(eb, prices, 100, "once");
  const a1000 = compute(ea, prices, 1000, "once"), b1000 = compute(eb, prices, 1000, "once");
  const aw = compute(ea, prices, 100, "weekly"), bw = compute(eb, prices, 100, "weekly");
  const w100 = winner(a100, b100, "sats");
  const wWeek = winner(aw, bw, "yearlyCad");
  const name = (s: "a" | "b") => (s === "a" ? c.aShort : c.bShort);

  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Cheapest way to buy bitcoin in Canada", path: CHEAPEST_PATH },
    { name: c.aShort + " vs " + c.bShort, path: comparePath(c.slug) },
  ];
  const ld = graphLd([breadcrumbLd(crumbs), faqLd(c.faq)]);
  const others = [...comparisonsFor(c.a), ...comparisonsFor(c.b)].filter((x) => x.comparison.slug !== c.slug)
    .filter((x, i, arr) => arr.findIndex((y) => y.comparison.slug === x.comparison.slug) === i);

  return (
    <>
      <JsonLd data={ld} />
      <Breadcrumbs crumbs={crumbs} />
      <section className="hero">
        <h1>{c.aShort} vs {c.bShort}: which gets you more bitcoin?</h1>
        <p>
          {w100 === "a" || w100 === "b"
            ? <>Right now, for a one-time C$100 buy, <strong>{name(w100)}</strong> gets you more: {fmtSats(a100.sats)} sats on {c.aShort} vs {fmtSats(b100.sats)} on {c.bShort}.</>
            : w100 === "tie" ? <>Right now, a one-time C$100 buy gets you about the same on both.</> : null}
          {(wWeek === "a" || wWeek === "b") && <> For C$100 every week over a year, <strong>{name(wWeek)}</strong> costs less in fees and spreads.</>}
        </p>
        {prices.mid && <span className="pricechip"><span>1 BTC ≈ {fmtCad(prices.mid, 0)}</span><span className="upd">· updated {torontoTime(prices.fetchedAt)}</span></span>}
      </section>

      <div className="grid2">
        <div>
          <section className="card">
            <h2 style={{ marginTop: 0 }}>Live head-to-head: sats you get</h2>
            <p className="small" style={{ marginTop: 0 }}>{c.intro}</p>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Scrollable table"><table className="table">
              <thead><tr><th>One-time buy</th><th className="num"><span className="th-tile"><Monogram entry={ea} />{c.aShort}</span></th><th className="num"><span className="th-tile"><Monogram entry={eb} />{c.bShort}</span></th></tr></thead>
              <tbody>
                <tr><td>C$100</td><td className="num">{satsCell(a100)}</td><td className="num">{satsCell(b100)}</td></tr>
                <tr><td>C$1,000</td><td className="num">{satsCell(a1000)}</td><td className="num">{satsCell(b1000)}</td></tr>
              </tbody>
            </table></div>
          </section>

          <section className="card">
            <h2 style={{ marginTop: 0 }}>Weekly buys: C$100/week over a year</h2>
            <p className="small muted" style={{ marginTop: 0 }}>C$100 every week is C$5,200 a year. &ldquo;Fees / yr&rdquo; is what you lose to fees and spreads over 52 buys. Try other amounts in the <Link href="/calculator">calculator</Link>.</p>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Scrollable table"><table className="table">
              <thead><tr><th></th><th className="num">{c.aShort}</th><th className="num">{c.bShort}</th></tr></thead>
              <tbody>
                <tr><td>Sats per weekly C$100</td><td className="num">{satsCell(aw)}</td><td className="num">{satsCell(bw)}</td></tr>
                <tr><td>Fees / yr</td><td className="num"><span className="sats">{aw.rankable ? fmtCad(aw.yearlyCad) : "—"}</span></td><td className="num"><span className="sats">{bw.rankable ? fmtCad(bw.yearlyCad) : "—"}</span></td></tr>
              </tbody>
            </table></div>
          </section>

          <NuanceCallout a={ea} b={eb} aShort={c.aShort} bShort={c.bShort} />

          <section className="card">
            <h2 style={{ marginTop: 0 }}>Fees, funding and withdrawals</h2>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Scrollable table"><table className="table">
              <thead><tr><th></th><th>{c.aShort}</th><th>{c.bShort}</th></tr></thead>
              <tbody>
                <tr><td>Trading fees and spread</td><td className="small">{ea.fee_summary}</td><td className="small">{eb.fee_summary}</td></tr>
                <tr><td>Deposits and CAD withdrawals</td><td className="small">{ea.funding}</td><td className="small">{eb.funding}</td></tr>
                <tr><td>Bitcoin withdrawal</td><td className="small">{ea.btc_withdrawal}</td><td className="small">{eb.btc_withdrawal}</td></tr>
                <tr><td>Withdraw to your own wallet</td><td className="small">{ea.self_custody ? "Yes" : "No"}{ea.tags.includes("non_custodial") ? " (non-custodial: paid straight to your wallet)" : ""}</td><td className="small">{eb.self_custody ? "Yes" : "No"}{eb.tags.includes("non_custodial") ? " (non-custodial: paid straight to your wallet)" : ""}</td></tr>
                <tr><td>Recurring buys</td><td className="small">{ea.tags.includes("recurring") ? (ea.tags.includes("zero_spread_recurring") ? "Yes, $0 spread after the first week" : "Yes") : "Not listed"}</td><td className="small">{eb.tags.includes("recurring") ? (eb.tags.includes("zero_spread_recurring") ? "Yes, $0 spread after the first week" : "Yes") : "Not listed"}</td></tr>
              </tbody>
            </table></div>
            <p className="tiny muted" style={{ marginBottom: 0 }}>Fee data last verified {ea.last_verified > eb.last_verified ? ea.last_verified : eb.last_verified}. Sources: <Link href={"/platforms/" + ea.slug}>{c.aShort} page</Link> · <Link href={"/platforms/" + eb.slug}>{c.bShort} page</Link>.</p>
          </section>

          <section className="card">
            <h2 style={{ marginTop: 0 }}>Who each is best for</h2>
            <div className="kv">
              <div><h3>{c.aShort}</h3><p className="small" style={{ margin: 0 }}>{c.bestForA}</p></div>
              <div><h3>{c.bShort}</h3><p className="small" style={{ margin: 0 }}>{c.bestForB}</p></div>
            </div>
          </section>

          <FaqSection faqs={c.faq} heading={c.aShort + " vs " + c.bShort + ": FAQ"} />

          <section className="card">
            <h2 style={{ marginTop: 0 }}>Keep comparing</h2>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li><Link href={"/platforms/" + ea.slug}>{ea.name} fees and details</Link></li>
              <li><Link href={"/platforms/" + eb.slug}>{eb.name} fees and details</Link></li>
              <li><Link href={CHEAPEST_PATH}>Cheapest way to buy bitcoin in Canada (live)</Link></li>
              <li><Link href="/calculator">Bitcoin fee calculator</Link></li>
              {others.map((x) => <li key={x.comparison.slug}><Link href={comparePath(x.comparison.slug)}>{x.comparison.aShort} vs {x.comparison.bShort}</Link></li>)}
            </ul>
          </section>
        </div>
        <aside>
          <SignupForm source={"compare:" + c.slug} />
          <div className="note"><strong>Not financial advice.</strong> &ldquo;Live&rdquo; numbers use the platform&apos;s own public price feed. &ldquo;Est.&rdquo; numbers apply published fees to the market price. <Link href="/methodology">How we calculate</Link>.</div>
        </aside>
      </div>
    </>
  );
}
