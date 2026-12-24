import Link from "next/link";
import type { Entry, Rail } from "@/lib/types";
import Monogram from "./Monogram";
import Qualifiers from "./Qualifiers";

const RAIL_SHORT: Record<Rail, string> = { on_chain: "On-chain", lightning: "Lightning", liquid: "Liquid" };

function differs(a: Entry, b: Entry) {
  if (!a.custody || !b.custody) return false;
  if (a.custody !== b.custody) return true;
  if ([...a.rails].sort().join() !== [...b.rails].sort().join()) return true;
  const pa = a.privacy.map((p) => p.kind).sort().join(), pb = b.privacy.map((p) => p.kind).sort().join();
  return pa !== pb;
}

function privacyLine(e: Entry) {
  if (e.privacy.length === 0) return "No Payjoin or CoinJoin.";
  return e.privacy.map((p) => p.label).join("; ") + ".";
}

/** Compare card only: drop the announcement date (kept on the full platform page) so both columns scan evenly. */
const compareDetail = (d: string) => d.replace(/\s*Announced [A-Z][a-z]{2} \d{1,2}, \d{4}\./g, "");

/** Apples-to-apples custody & privacy callout, shown only when the two platforms differ. */
export default function NuanceCallout({ a, b, aShort, bShort }: { a: Entry; b: Entry; aShort: string; bShort: string }) {
  if (!differs(a, b)) return null;
  const cols = [{ e: a, s: aShort }, { e: b, s: bShort }];
  const special = a.slug === "bull-bitcoin" && b.slug === "ndax";
  return (
    <section className="card nuance-callout" aria-labelledby="nuance-h">
      <h2 id="nuance-h" style={{ marginTop: 0 }}>Custody &amp; privacy nuance</h2>
      <p className="small" style={{ marginTop: 0 }}>
        {special
          ? <>The sats gap isn&apos;t the whole story. <strong>Bull Bitcoin</strong> is non-custodial and pays straight to your wallet, adds Payjoin by default on on-chain trades in BULL Wallet, batches on-chain payouts hourly, and supports Liquid. <strong>NDAX</strong> is custodial, but its Flex withdrawal is free if you can wait up to 12 hours, and it supports Lightning. Pick based on whether you value coins landing in your own wallet automatically and extra privacy, or the lowest cost plus a free slow withdrawal.</>
          : <>These two handle custody, privacy or withdrawal networks differently, so compare more than the sats.</>}
      </p>
      <div className="nuance-grid">
        {cols.map(({ e, s }) => (
          <div key={e.slug} className="nuance-col">
            <div className="nuance-head"><Monogram entry={e} /><strong>{s}</strong></div>
            <div className="nuance-badges">
              {e.custody === "custodial" && <span className="qbadge static">Custodial</span>}
              <Qualifiers entry={e} showBatched />
            </div>
            <dl className="kv small">
              <div><dt>Custody</dt><dd>{e.custody_note}</dd></div>
              <div><dt>Networks</dt><dd>{e.rails.map((r) => RAIL_SHORT[r]).join(", ")}</dd></div>
              <div><dt>Privacy</dt><dd>{privacyLine(e)}{e.privacy.length > 0 && <ul className="rail-list">{e.privacy.map((p) => <li key={p.kind}>{compareDetail(p.detail)}</li>)}</ul>}</dd></div>
              <div><dt>Withdrawal cost</dt><dd>{e.btc_withdrawal}</dd></div>
            </dl>
            <p className="tiny" style={{ margin: "6px 0 0" }}><Link href={"/platforms/" + e.slug}>{s} custody details</Link></p>
          </div>
        ))}
      </div>
    </section>
  );
}
