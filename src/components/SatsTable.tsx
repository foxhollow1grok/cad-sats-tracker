import Link from "next/link";
import type { Result } from "@/lib/pricing";
import { fmtPct, fmtSats } from "@/lib/pricing";

export default function SatsTable({ ranked, amount }: { ranked: Result[]; amount: number | string }) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Scrollable table"><table className="table">
      <thead>
        <tr><th className="rank">#</th><th>Platform</th><th className="num">Sats for C${amount}</th><th className="num">Cost</th></tr>
      </thead>
      <tbody>
        {ranked.map((r, i) => (
          <tr key={r.entry.slug} className={i === 0 ? "best" : ""}>
            <td className="rank">{i + 1}</td>
            <td>
              <Link className="pname" href={`/platforms/${r.entry.slug}`}>{r.entry.name}</Link>
              {i === 0 && <span className="badge best">Best</span>}
              {r.live ? <span className="badge live">Live</span> : <span className="badge est">Est.</span>}
              <span className="basis">{r.basis}</span>
            </td>
            <td className="num"><span className="sats">{fmtSats(r.sats)}</span></td>
            <td className="num">{fmtPct(r.costPct)}</td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}
