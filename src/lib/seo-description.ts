// Meta descriptions for platform pages. Search snippets read best at roughly 120-155 characters,
// so short fee summaries get a clear, accurate lead-in and (if still short) a short site tail.
import type { Entry } from "./types";

export const DESC_MIN = 110;
export const DESC_MAX = 155;

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** Trim to max characters on a word boundary, without cutting mid-word or leaving dangling punctuation. */
export function trimDescription(s: string, max = DESC_MAX): string {
  const t = clean(s);
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.(\-–]+$/, "") + "…";
}

const pct = (n: number | null | undefined) => (n === null || n === undefined ? null : `${n}%`);

export function platformDescription(e: Pick<Entry, "name" | "kind" | "fee_summary" | "mer_pct" | "commission_cad">): string {
  const fee = clean(e.fee_summary);
  const short = e.name.replace(/\s*\(.*\)$/, "").trim();
  let lead: string;
  let tail: string;
  if (e.kind === "etf") {
    const mer = pct(e.mer_pct);
    lead = `${e.name}${mer ? ` MER ${mer}` : ""}: fees, yearly cost, and how to buy this Canadian spot bitcoin ETF in a TFSA or RRSP.`;
    tail = "Compare Canadian bitcoin ETFs on Satsquatch.";
  } else if (e.kind === "broker") {
    lead = `${short} commissions and fees for buying Canadian bitcoin ETFs in a TFSA, RRSP or FHSA.`;
    tail = "Compare brokers on Satsquatch.";
  } else {
    lead = `${short} fees in Canada: how many sats C$100 gets you after trading fees and spreads, plus funding and withdrawals.`;
    tail = "Compare live on Satsquatch.";
  }

  // Already a good length: keep the platform's own fee summary as-is.
  if (fee.length >= DESC_MIN) return trimDescription(fee);

  let d = fee ? `${lead} ${fee}` : lead;
  if (d.length < DESC_MIN) d = `${d} ${tail}`;
  return trimDescription(d);
}
