"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Entry, Prices } from "@/lib/types";
import { rankAll, fmtCad, fmtPct, fmtSats, type Mode } from "@/lib/pricing";

export default function Calculator({ entries, prices }: { entries: Entry[]; prices: Prices }) {
  const [amountStr, setAmountStr] = useState("100");
  const [mode, setMode] = useState<Mode>("weekly");
  const amount = Math.max(0, Math.min(1_000_000, Number(amountStr.replace(/[^0-9.]/g, "")) || 0));
  const { ranked, unranked } = useMemo(() => rankAll(entries, prices, amount, mode), [entries, prices, amount, mode]);
  const worst = ranked.length ? ranked[ranked.length - 1].yearlyCad ?? 0 : 0;

  return (
    <>
      <div className="card">
        <div style={{ display: "grid", gap: 12 }}>
          <label>How much CAD?
            <input inputMode="decimal" value={amountStr} onChange={(e) => setAmountStr(e.target.value)} aria-label="Amount in CAD" />
          </label>
          <div>
            <div className="toggle" role="group" aria-label="Buying schedule">
              <button className={mode === "once" ? "on" : ""} onClick={() => setMode("once")}>One-time</button>
              <button className={mode === "weekly" ? "on" : ""} onClick={() => setMode("weekly")}>Every week</button>
            </div>
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            {mode === "weekly" ? <>Buying {fmtCad(amount)} every week = {fmtCad(amount * 52, 0)} a year. &ldquo;Fees / yr&rdquo; is what you lose to fees and spreads over 52 buys.</> : <>A single {fmtCad(amount)} buy. For ETFs, &ldquo;Fees / yr&rdquo; adds one year of MER.</>}
          </p>
        </div>
      </div>

      <div className="card" style={{ padding: "6px 10px" }}>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Scrollable table"><table className="table">
          <thead><tr><th className="rank">#</th><th>Platform</th><th className="num">Sats / buy</th><th className="num">Fees / yr</th></tr></thead>
          <tbody>
            {ranked.map((r, i) => (
              <tr key={r.entry.slug} className={i === 0 ? "best" : ""}>
                <td className="rank">{i + 1}</td>
                <td>
                  <Link className="pname" href={`/platforms/${r.entry.slug}`}>{r.entry.kind === "etf" ? r.entry.ticker + " (ETF)" : r.entry.name}</Link>
                  {r.live ? <span className="badge live">Live</span> : <span className="badge est">Est.</span>}
                  <span className="basis">{r.basis} · cost {fmtPct(r.costPct)} per buy</span>
                </td>
                <td className="num mono">{fmtSats(r.sats)}</td>
                <td className="num mono"><strong>{fmtCad(r.yearlyCad)}</strong>{i === 0 && worst > 0 && r.yearlyCad !== null ? <span className="basis">saves {fmtCad(worst - r.yearlyCad, 0)} vs last</span> : null}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>

      {unranked.length > 0 && (
        <div className="card">
          <h3>Not ranked (spread not published)</h3>
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
            {unranked.map((r) => <li key={r.entry.slug}><Link href={`/platforms/${r.entry.slug}`}>{r.entry.name}</Link>: {r.basis}</li>)}
          </ul>
        </div>
      )}
      <p className="tiny muted">ETF rows assume a $0-commission broker and ignore the ETF&apos;s own bid/ask spread on the TSX. Weekly ETF MER is estimated on your average balance over the year. Not financial advice. Prices as of page load.</p>
    </>
  );
}
