import Link from "next/link";
import type { Entry, Rail } from "@/lib/types";
import QualifierBadge from "./QualifierBadge";
import Qualifiers from "./Qualifiers";

const RAIL_LABEL: Record<Rail, string> = { on_chain: "On-chain (Bitcoin network)", lightning: "⚡ Lightning", liquid: "Liquid" };

function fmtDate(d: string | null) {
  if (!d) return null;
  return new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

/** "Custody, privacy & withdrawals" card for exchange/app platform pages. */
export default function CustodyCard({ entry }: { entry: Entry }) {
  if (!entry.custody) return null;
  const short = entry.name.replace(/\s*\(.*\)$/, "");
  const checked = fmtDate(entry.nuance_checked);
  return (
    <div className="card custody-card">
      <h2>Custody, privacy &amp; withdrawals</h2>
      <div className="custody-badges">
        {entry.custody === "non_custodial"
          ? <QualifierBadge kind="non_custodial" />
          : <span className="qbadge static">Custodial</span>}
        <Qualifiers entry={{ ...entry, custody: null }} showBatched />
      </div>
      <dl className="kv">
        <div>
          <dt>Custody</dt>
          <dd>{entry.custody_note}</dd>
        </div>
        <div>
          <dt>Withdrawal networks</dt>
          <dd>
            <ul className="rail-list">
              {entry.rails.map((r) => (
                <li key={r}><strong>{RAIL_LABEL[r]}</strong>{entry.rail_notes?.[r] ? <>: {entry.rail_notes[r]}</> : null}</li>
              ))}
            </ul>
          </dd>
        </div>
        <div>
          <dt>Withdrawal cost</dt>
          <dd>{entry.btc_withdrawal}</dd>
        </div>
        <div>
          <dt>Privacy features</dt>
          <dd>
            {entry.privacy.length > 0 ? (
              <ul className="rail-list">
                {entry.privacy.map((p) => <li key={p.kind}><strong>{p.label}</strong>: {p.detail}</li>)}
              </ul>
            ) : (
              <>No CoinJoin or Payjoin offered on {short}, based on the platform&apos;s own pages we checked.</>
            )}
          </dd>
        </div>
      </dl>
      <p className="tiny muted custody-src">
        Sources: {entry.nuance_sources.map((s, i) => (
          <span key={s.url}>{i > 0 ? " · " : ""}<a href={s.url} rel="nofollow noopener" target="_blank">{s.label}</a></span>
        ))}
        {checked ? <>. Checked {checked}.</> : null} <Link href={`/report?p=${entry.slug}`}>Report a change</Link>.
      </p>
    </div>
  );
}
