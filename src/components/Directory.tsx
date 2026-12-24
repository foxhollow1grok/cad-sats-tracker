"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Entry } from "@/lib/types";
import { KIND_LABEL, TAG_LABEL } from "@/lib/entries";
import Monogram from "@/components/Monogram";
import Qualifiers from "@/components/Qualifiers";

const KINDS = [["all", "All"], ["exchange", "Exchanges"], ["app", "Apps"], ["etf", "ETFs"], ["broker", "Brokers"]] as const;
const FEATURES = ["interac", "self_custody", "non_custodial", "bitcoin_only", "order_book", "recurring", "zero_spread_recurring", "tfsa_rrsp", "zero_commission"];

function costLine(e: Entry) {
  if (e.kind === "etf") return `MER ${e.mer_pct}%`;
  if (e.kind === "broker") return e.commission_cad === 0 ? "$0 commission on ETFs" : `From $${e.commission_cad} per trade`;
  const parts = [];
  if (e.fee_pct) parts.push(`${e.fee_pct}% fee`);
  if (e.spread_pct !== null && e.pricing_model !== "spread_est") parts.push(e.spread_low_pct !== null ? `${e.spread_low_pct}–${e.spread_pct}% spread` : `${e.spread_pct}% spread`);
  if (e.pricing_model === "spread_est" || e.pricing_model === "unpublished") parts.push("spread not published");
  if (e.pricing_model === "quote_live") parts.push("spread in live price");
  return parts.join(" + ") || "See details";
}

export default function Directory({ entries, initialType }: { entries: Entry[]; initialType?: string }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<string>(KINDS.some(([k]) => k === initialType) ? initialType! : "all");
  const [features, setFeatures] = useState<string[]>([]);
  const logged = useRef<string>("");

  const results = useMemo(() => {
    const qq = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (kind !== "all" && e.kind !== kind) return false;
      if (features.some((f) => (f === "non_custodial" ? e.custody !== "non_custodial" && !e.tags.includes(f) : !e.tags.includes(f)))) return false;
      if (!qq) return true;
      const hay = [e.name, e.ticker, e.summary, e.fee_summary, ...e.tags.map((t) => TAG_LABEL[t] || t)].join(" ").toLowerCase();
      return qq.split(/\s+/).every((w) => hay.includes(w));
    });
  }, [entries, query, kind, features]);

  useEffect(() => {
    const qq = query.trim();
    if (results.length || qq.length < 2) return;
    const key = `${qq}|${kind}|${features.join(",")}`;
    const t = setTimeout(() => {
      if (logged.current === key) return;
      logged.current = key;
      fetch("/api/search-miss", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query: qq, filters: `${kind};${features.join(",")}` }) }).catch(() => {});
    }, 1200);
    return () => clearTimeout(t);
  }, [results.length, query, kind, features]);

  return (
    <>
      <div className="card" style={{ display: "grid", gap: 10 }}>
        <input type="search" placeholder="Search platforms, ETFs, features…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search" />
        <div className="chips" role="group" aria-label="Type">
          {KINDS.map(([k, label]) => <button key={k} className={`chip ${kind === k ? "on" : ""}`} onClick={() => setKind(k)}>{label}</button>)}
        </div>
        <div className="chips" role="group" aria-label="Features">
          {FEATURES.map((f) => (
            <button key={f} className={`chip ${features.includes(f) ? "on" : ""}`} onClick={() => setFeatures((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]))}>{TAG_LABEL[f]}</button>
          ))}
        </div>
      </div>
      <p className="small muted" style={{ margin: "10px 2px" }}>{results.length} result{results.length === 1 ? "" : "s"}</p>
      {results.length === 0 ? (
        <div className="card"><p>Nothing matches that yet. We log empty searches so we know what to add next. Know a platform we&apos;re missing? <Link href="/report">Tell us</Link>.</p></div>
      ) : (
        <div className="listing">
          {results.map((e) => (
            <div key={e.slug} className="card">
              <span className="tiny muted">{KIND_LABEL[e.kind]}</span>
              <span className="dir-head"><Monogram entry={e} /><Link href={`/platforms/${e.slug}`} className="dir-name"><strong>{e.name}</strong></Link></span>
              <span className="small">{costLine(e)}</span>
              <span>{e.tags.filter((t) => TAG_LABEL[t] && !["etf", "broker", "non_custodial"].includes(t)).slice(0, 4).map((t) => <span key={t} className="tagpill">{TAG_LABEL[t]}</span>)}</span>
              <Qualifiers entry={e} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
