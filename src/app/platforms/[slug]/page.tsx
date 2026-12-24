import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEntries, getEntry, KIND_LABEL, TAG_LABEL } from "@/lib/entries";
import { getPrices } from "@/lib/prices";
import { compute, rankBySats, fmtCad, fmtPct, fmtSats } from "@/lib/pricing";
import SignupForm from "@/components/SignupForm";
import { CHEAPEST_PATH, comparePath, comparisonsFor } from "@/lib/comparisons";
import { breadcrumbLd, faqLd, graphLd, type Faq } from "@/lib/jsonld";
import { pageOg } from "@/lib/og";
import { Breadcrumbs, FaqSection, JsonLd } from "@/components/Seo";
import { platformDescription } from "@/lib/seo-description";
import Monogram from "@/components/Monogram";
import CustodyCard from "@/components/CustodyCard";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const e = await getEntry(slug);
  if (!e) return { title: "Not found" };
  const title = e.kind === "etf" ? `${e.name}: MER, fees and how to buy in Canada` : e.kind === "broker" ? `${e.name}: commissions for bitcoin ETFs` : `${e.name} fees in Canada: how many sats C$100 gets you`;
  const description = platformDescription(e);
  const path = `/platforms/${e.slug}`;
  return { title, description, alternates: { canonical: path }, ...pageOg(title, description, path) };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry = await getEntry(slug);
  if (!entry) notFound();
  const needsPrice = entry.kind === "exchange" || entry.kind === "app";
  const [prices, all] = await Promise.all([needsPrice ? getPrices() : Promise.resolve(null), needsPrice ? getEntries() : Promise.resolve([])]);
  const r = prices ? compute(entry, prices, 100, "once") : null;
  const rw = prices && entry.recurring_spread_pct !== null ? compute(entry, prices, 100, "weekly") : null;
  const rank = prices ? rankBySats(all, prices, 100).ranked.findIndex((x) => x.entry.slug === entry.slug) : -1;
  const outbound = `/go/${entry.slug}`;
  const short = entry.name.replace(/\s*\(.*\)$/, "");
  const related = comparisonsFor(entry.slug);
  const path = `/platforms/${entry.slug}`;
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Platforms", path: "/platforms" },
    { name: short, path },
  ];
  const faqs: Faq[] = [];
  if (r) {
    faqs.push(r.rankable
      ? { q: `How many sats does C$100 get you on ${short} right now?`, a: `Right now, C$100 gets you about ${fmtSats(r.sats)} sats on ${short} (${r.basis.toLowerCase()}), an all-in cost of about ${fmtPct(r.costPct)} vs the market price.${rank >= 0 ? ` Ranked #${rank + 1} on our live table.` : ""}` }
      : { q: `How much does it cost to buy bitcoin on ${short}?`, a: `${r.basis}. ${short} doesn't publish its spread, so we don't rank it or guess. Compare its checkout quote with the live table on our homepage before you buy.` });
  }
  if (entry.kind === "etf") {
    faqs.push({ q: `What does ${short} cost per year?`, a: `${short} has an MER of ${entry.mer_pct}% a year, about ${fmtCad(entry.mer_pct ?? 0)} per C$100 invested. You buy it through a brokerage account, and it can be held in a TFSA or RRSP.` });
    faqs.push({ q: `Can I withdraw bitcoin from ${short} to my own wallet?`, a: "No. A bitcoin ETF gives you price exposure through fund units, not coins you can move to your own wallet." });
  } else if (entry.kind === "broker") {
    faqs.push({ q: `Can I buy bitcoin ETFs through ${short}?`, a: `${entry.fee_summary ?? ""} Canadian spot bitcoin ETFs trade on the TSX and can be held in a TFSA or RRSP.`.trim() });
  } else {
    faqs.push({ q: `What are ${short}'s fees?`, a: entry.fee_summary ?? "See the provider's fee page, linked in Sources below." });
    faqs.push({ q: `Can I withdraw bitcoin from ${short} to my own wallet?`, a: `${entry.self_custody ? "Yes." : "No."} ${entry.btc_withdrawal ?? ""}`.trim() });
  }
  if (entry.kind !== "etf" && entry.kind !== "broker" && entry.funding) faqs.push({ q: `How do I fund ${short} in CAD?`, a: entry.funding });
  const ld = graphLd([breadcrumbLd(crumbs), faqLd(faqs)]);

  return (
    <>
      <JsonLd data={ld} />
      <Breadcrumbs crumbs={crumbs} />
      <section className="hero">
        <span className="tiny muted">{KIND_LABEL[entry.kind]}</span>
        <h1 className="with-tile"><Monogram entry={entry} size={28} /><span>{entry.name}</span></h1>
        <p>{entry.summary}</p>
      </section>
      <div className="grid2">
        <div>
          {r && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>C$100 on {entry.name} right now</h2>
              {r.rankable ? (
                <>
                  <p style={{ fontSize: "1.6rem", fontWeight: 800, margin: "4px 0" }}>{fmtSats(r.sats)} sats {r.live ? <span className="badge live">Live</span> : <span className="badge est">Est.</span>}</p>
                  <p className="small muted">{r.basis}. All-in cost about {fmtPct(r.costPct)} ({fmtCad(r.costCad)}) vs the market price.{rank >= 0 ? <> Ranked #{rank + 1} on the <Link href="/">live table</Link>.</> : null}</p>
                  {rw && rw.rankable && <p className="small"><strong>Weekly recurring buy:</strong> {fmtSats(rw.sats)} sats per C$100 ({rw.basis.toLowerCase()}).</p>}
                </>
              ) : (
                <p className="small">{r.basis}. We don&apos;t guess at unpublished spreads, so this one isn&apos;t ranked.{r.satsUpperBound ? <> Best case before the spread: {fmtSats(r.satsUpperBound)} sats.</> : null}</p>
              )}
            </div>
          )}
          <div className="card">
            <dl className="kv">
              <div><dt>Fees</dt><dd>{entry.fee_summary}</dd></div>
              {entry.kind === "etf" && <div><dt>MER / management fee</dt><dd>{entry.mer_pct}% / {entry.mgmt_fee_pct}% per year ({fmtCad(entry.mer_pct ?? 0)} per C$100)</dd></div>}
              <div><dt>Funding</dt><dd>{entry.funding}</dd></div>
              <div><dt>Limits</dt><dd>{entry.limits}</dd></div>
              <div><dt>Withdraw to your own wallet</dt><dd>{entry.btc_withdrawal}</dd></div>
              <div><dt>Current promo</dt><dd>{entry.promo ? <>{entry.promo}{entry.promo_source_url ? <> (<a href={entry.promo_source_url} rel="nofollow noopener" target="_blank">source</a>)</> : null}</> : "No verified promo right now."}</dd></div>
            </dl>
            <p style={{ marginTop: 12 }}>{entry.tags.filter((t) => TAG_LABEL[t]).map((t) => <span key={t} className="tagpill">{TAG_LABEL[t]}</span>)}</p>
            <p style={{ marginTop: 12 }}><a className="btn" href={outbound} rel="sponsored nofollow noopener" target="_blank">Visit {entry.name.replace(/\s*\(.*\)$/, "")} →</a></p>
          </div>
          <CustodyCard entry={entry} />
          <div className="card">
            <h2>Sources</h2>
            <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
              {entry.sources.map((s) => <li key={s.url}><a href={s.url} rel="nofollow noopener" target="_blank">{s.label}</a></li>)}
            </ul>
            <p className="tiny muted" style={{ marginTop: 8 }}>Last verified {entry.last_verified}. Fees change; always check the final quote. Not financial advice. <Link href={`/report?p=${entry.slug}`}>Report a fee change</Link>.</p>
          </div>
        </div>
        <aside>
          <SignupForm source={`platform:${entry.slug}`} />
          <div className="card"><h2 style={{ marginTop: 0 }}>Compare</h2><p className="small muted">See how {short} stacks up on one-time and weekly buys.</p>
            <ul className="small" style={{ paddingLeft: 18 }}>
              {related.map((x) => <li key={x.comparison.slug}><Link href={comparePath(x.comparison.slug)}>{x.selfShort} vs {x.otherShort}</Link></li>)}
              <li><Link href={CHEAPEST_PATH}>Cheapest way to buy bitcoin in Canada (live)</Link></li>
              {related.length === 0 && <li><Link href="/platforms">All platforms</Link></li>}
            </ul>
            <Link className="btn secondary" href="/calculator">Open the calculator</Link></div>
        </aside>
      </div>
      <div style={{ marginTop: 12 }}>
        <FaqSection faqs={faqs} heading={`${short} FAQ`} />
      </div>
    </>
  );
}
