// Monday newsletter: "The Satsquatch Monday report".
// Builds the issue from the same live data as the home page, stores it in newsletter_issues,
// and sends it through Resend under strict guards (see guardSend).
import { q, hasDb } from "./db";
import { getEntries } from "./entries";
import { getPrices } from "./prices";
import { rankAll, rankBySats, fmtCad, fmtPct, fmtSats, type Result } from "./pricing";
import type { Entry } from "./types";
import { postalAddress } from "./unsubscribe";

export const PUBLIC_SITE = "https://satsquatch.ca"; // canonical domain (cad-sats-tracker.vercel.app still serves the site)
export const TEST_RECIPIENT = "foxhollow@mail.grokbot.com"; // only address the Resend test sender can deliver to
export const TEST_SENDER = "Satsquatch <onboarding@resend.dev>";

export interface IssueRow { name: string; slug: string; sats: string; cost: string; basis: string; live: boolean; referral: boolean; yearly?: string }
export interface IssueData {
  issueKey: string;
  dateLabel: string;
  btcCad: number | null;
  oneTime: IssueRow[];
  oneTimeBest: IssueRow | null;
  weekly: IssueRow[];
  weeklyBest: IssueRow | null;
  unranked: { name: string; slug: string; basis: string }[];
  etfs: { ticker: string; slug: string; mer: number | null }[];
  feeChanges: { name: string; text: string; source: string | null }[];
  commentary: string;
  referralCount: number;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function torontoMondayKey(d = new Date()) {
  // Monday of the current week in Toronto.
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const y = +get("year"), m = +get("month"), day = +get("day");
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  const base = new Date(Date.UTC(y, m - 1, day));
  base.setUTCDate(base.getUTCDate() - ((wd + 6) % 7));
  return base.toISOString().slice(0, 10);
}

function dateLabel(key: string) {
  return new Date(key + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

const row = (r: Result): IssueRow => ({
  name: r.entry.kind === "etf" ? `${r.entry.ticker} (ETF)` : r.entry.name,
  slug: r.entry.slug,
  sats: fmtSats(r.sats),
  cost: fmtPct(r.costPct),
  basis: r.basis,
  live: r.live,
  referral: !!r.entry.referral_url,
  yearly: r.yearlyCad === null ? "—" : fmtCad(r.yearlyCad, 2),
});

function commentary(once: IssueRow[], weekly: IssueRow[], entries: Entry[]): string {
  const out: string[] = [];
  if (once[0] && once[1]) {
    out.push(`For a one-time C$100 buy, ${once[0].name} comes out on top at ${once[0].sats} sats, just ahead of ${once[1].name}.`);
  }
  const last = once[once.length - 1];
  if (once[0] && last && last !== once[0]) {
    const a = Number(once[0].sats.replace(/,/g, "")), b = Number(last.sats.replace(/,/g, ""));
    if (a > b) out.push(`The gap to the most expensive ranked option (${last.name}) is about ${(a - b).toLocaleString("en-CA")} sats on a single C$100 buy.`);
  }
  const shake = entries.find((e) => e.slug === "shakepay");
  if (weekly[0]) {
    if (shake && weekly[0].slug === "shakepay") {
      out.push(`Buying every week changes the picture: Shakepay's bitcoin recurring buys drop to $0 spread after the first week, which puts it first for weekly stacking.`);
    } else {
      out.push(`For weekly buys, ${weekly[0].name} has the lowest yearly fee drag.`);
    }
  }
  out.push(`Rows marked "Live" use the platform's own public price feed; "Est." rows apply the platform's published fees to the market price. Always check the final quote before you buy.`);
  return out.join(" ");
}

export async function buildIssue(issueKey = torontoMondayKey()): Promise<{ data: IssueData; subject: string; preheader: string; html: string; text: string }> {
  const [entries, prices] = await Promise.all([getEntries(), getPrices()]);
  const once = rankBySats(entries, prices, 100);
  const wk = rankAll(entries, prices, 100, "weekly");
  const oneTime = once.ranked.slice(0, 6).map(row);
  const weekly = wk.ranked.slice(0, 5).map(row);
  const etfs = entries.filter((e) => e.kind === "etf").sort((a, b) => (a.mer_pct ?? 99) - (b.mer_pct ?? 99)).map((e) => ({ ticker: e.ticker ?? e.name, slug: e.slug, mer: e.mer_pct }));

  let feeChanges: IssueData["feeChanges"] = [];
  if (hasDb()) {
    const rows = await q(
      `SELECT COALESCE(e.name, f.platform_name, 'Unknown') AS name, f.what_changed, f.source_url
       FROM fee_reports f LEFT JOIN entries e ON e.slug = f.entry_slug
       WHERE f.status = 'approved' AND f.reviewed_at >= now() - interval '7 days' ORDER BY f.reviewed_at DESC LIMIT 5`
    );
    feeChanges = rows.map((r) => ({ name: r.name, text: r.what_changed, source: r.source_url }));
  }

  const data: IssueData = {
    issueKey,
    dateLabel: dateLabel(issueKey),
    btcCad: prices.mid,
    oneTime,
    oneTimeBest: oneTime[0] ?? null,
    weekly,
    weeklyBest: weekly[0] ?? null,
    unranked: once.unranked.map((r) => ({ name: r.entry.name, slug: r.entry.slug, basis: r.basis })),
    etfs,
    feeChanges,
    commentary: commentary(oneTime, weekly, entries),
    referralCount: entries.filter((e) => e.referral_url).length,
  };

  const subject = data.oneTimeBest
    ? `Satsquatch Monday report: ${data.oneTimeBest.name} gets you the most for C$100 (${data.oneTimeBest.sats} sats)`
    : `Satsquatch Monday report: ${data.dateLabel}`;
  const preheader = data.btcCad ? `1 BTC ≈ ${fmtCad(data.btcCad, 0)}. Where C$100 buys the most sats in Canada this week.` : "Where C$100 buys the most sats in Canada this week.";
  return { data, subject, preheader, html: renderHtml(data, preheader), text: renderText(data) };
}

const go = (slug: string) => `${PUBLIC_SITE}/go/${slug}`;
const tag = (live: boolean) => `<span style="font-size:10px;font-weight:700;padding:1px 5px;border-radius:4px;${live ? "background:#e3f6ea;color:#137a3f" : "background:#fff4dc;color:#8a5a00"}">${live ? "LIVE" : "EST."}</span>`;
const linkLabel = (r: { referral: boolean }) => (r.referral ? "Referral link" : "Official site link");

function table(rows: IssueRow[], head: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px">
  <tr style="color:#5d6470;font-size:11px;text-transform:uppercase;letter-spacing:.04em"><th align="left" style="padding:6px 4px">#</th><th align="left" style="padding:6px 4px">Platform</th><th align="right" style="padding:6px 4px">${head}</th><th align="right" style="padding:6px 4px">Cost</th></tr>
  ${rows.map((r, i) => `<tr style="${i === 0 ? "background:#f2fbf5" : ""}">
    <td style="padding:8px 4px;border-top:1px solid #e6e3dc;color:#5d6470">${i + 1}</td>
    <td style="padding:8px 4px;border-top:1px solid #e6e3dc"><a href="${PUBLIC_SITE}/platforms/${r.slug}" style="color:#16181d;font-weight:700;text-decoration:none">${esc(r.name)}</a> ${tag(r.live)}${i === 0 ? ' <span style="font-size:10px;font-weight:700;padding:1px 5px;border-radius:4px;background:#f7931a;color:#fff">BEST</span>' : ""}<br><span style="font-size:11px;color:#5d6470">${esc(r.basis)}</span></td>
    <td align="right" style="padding:8px 4px;border-top:1px solid #e6e3dc;font-weight:700;white-space:nowrap">${r.sats}</td>
    <td align="right" style="padding:8px 4px;border-top:1px solid #e6e3dc;white-space:nowrap">${r.cost}</td></tr>`).join("\n")}
</table>`;
}

export interface RenderOptions {
  /** Per-subscriber signed unsubscribe URL. Omitted in previews/dry runs (a generic "reply unsubscribe" line is shown instead). */
  unsubscribeUrl?: string;
}

function footerHtml(o: RenderOptions): string {
  const addr = postalAddress();
  const unsub = o.unsubscribeUrl
    ? `<a href="${esc(o.unsubscribeUrl)}" style="color:#5d6470">Unsubscribe in one click</a>`
    : `To unsubscribe, reply with "unsubscribe".`;
  return `<strong>Not financial advice.</strong> Prices move every second and platforms change fees. Check the final quote before you buy.<br>
  You're getting this because you signed up at <a href="${PUBLIC_SITE}" style="color:#5d6470">satsquatch.ca</a>. ${unsub}${addr ? `<br>
  ${esc(SITE_POSTAL_PREFIX)}${esc(addr)}` : ""}`;
}
const SITE_POSTAL_PREFIX = "Satsquatch · ";

export function renderHtml(d: IssueData, preheader: string, o: RenderOptions = {}): string {
  const best = d.oneTimeBest;
  const bestLinks = d.oneTime.slice(0, 3);
  return `<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc("The Satsquatch Monday report")}</title></head>
<body style="margin:0;padding:0;background:#fbfaf7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#16181d">
<div style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e6e3dc;border-radius:12px">
<tr><td style="background:#16181d;padding:14px 20px;border-radius:12px 12px 0 0;color:#fff;font-weight:800;font-size:18px"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:50%;background:#f7931a;margin-right:8px">🦶</span>Satsquatch <span style="font-weight:400;font-size:12px;color:#ffd39b;margin-left:6px">Track down the cheapest bitcoin in Canada</span></td></tr>
<tr><td style="padding:20px">
  <p style="margin:0;color:#5d6470;font-size:13px">The Satsquatch Monday report · ${esc(d.dateLabel)}</p>
  <h1 style="margin:6px 0 8px;font-size:24px;line-height:1.2">${best ? `Best price this week: ${esc(best.name)}` : "This week's bitcoin buy costs in CAD"}</h1>
  ${best ? `<p style="margin:0 0 6px;font-size:16px">C$100 gets you <strong>${best.sats} sats</strong> on ${esc(best.name)} (all-in cost ${best.cost} vs the market price).</p>` : ""}
  ${d.btcCad ? `<p style="margin:0;display:inline-block;background:#fff3e2;color:#9a5200;border-radius:999px;padding:3px 10px;font-size:13px;font-weight:600">1 BTC ≈ ${fmtCad(d.btcCad, 0)}</p>` : ""}

  <h2 style="font-size:17px;margin:22px 0 6px">C$100, one-time buy</h2>
  ${table(d.oneTime, "Sats for C$100")}

  <h2 style="font-size:17px;margin:22px 0 6px">Buying C$100 every week? Ranked by lowest yearly fee drag</h2>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px">
  <tr style="color:#5d6470;font-size:11px;text-transform:uppercase"><th align="left" style="padding:6px 4px">#</th><th align="left" style="padding:6px 4px">Platform</th><th align="right" style="padding:6px 4px">Sats / buy</th><th align="right" style="padding:6px 4px">Yearly fees</th></tr>
  ${d.weekly.map((r, i) => `<tr style="${i === 0 ? "background:#f2fbf5" : ""}"><td style="padding:7px 4px;border-top:1px solid #e6e3dc;color:#5d6470">${i + 1}</td><td style="padding:7px 4px;border-top:1px solid #e6e3dc"><a href="${PUBLIC_SITE}/platforms/${r.slug}" style="color:#16181d;font-weight:700;text-decoration:none">${esc(r.name)}</a>${i === 0 ? ' <span style="font-size:10px;font-weight:700;padding:1px 5px;border-radius:4px;background:#f7931a;color:#fff">LOWEST FEES</span>' : ""}<br><span style="font-size:11px;color:#5d6470">${esc(r.basis)}</span></td><td align="right" style="padding:7px 4px;border-top:1px solid #e6e3dc;font-weight:700;white-space:nowrap">${r.sats}</td><td align="right" style="padding:7px 4px;border-top:1px solid #e6e3dc;white-space:nowrap">${r.yearly ?? "—"}</td></tr>`).join("\n")}
  </table>
  <p style="margin:4px 0 0;font-size:11px;color:#5d6470">Yearly fees = estimated fee drag on 52 weekly C$100 buys (ETF MERs included).</p>
  <p style="margin:6px 0 0;font-size:12px"><a href="${PUBLIC_SITE}/calculator" style="color:#9a5200">Try your own amount in the calculator →</a></p>

  <h2 style="font-size:17px;margin:22px 0 6px">Quick take</h2>
  <p style="margin:0;font-size:14px;line-height:1.5">${esc(d.commentary)}</p>

  <h2 style="font-size:17px;margin:22px 0 6px">Fee &amp; promo changes</h2>
  ${d.feeChanges.length ? `<ul style="margin:0;padding-left:18px;font-size:14px">${d.feeChanges.map((f) => `<li><strong>${esc(f.name)}:</strong> ${esc(f.text)}${f.source ? ` (<a href="${esc(f.source)}" style="color:#9a5200">source</a>)` : ""}</li>`).join("")}</ul>` : `<p style="margin:0;font-size:14px;color:#5d6470">No verified fee or promo changes this week. Spotted one? <a href="${PUBLIC_SITE}/report" style="color:#9a5200">Tell us</a>.</p>`}

  <h2 style="font-size:17px;margin:22px 0 6px">Bitcoin ETFs (TFSA / RRSP)</h2>
  <p style="margin:0;font-size:14px">${d.etfs.map((e) => `<a href="${PUBLIC_SITE}/platforms/${e.slug}" style="color:#16181d">${esc(e.ticker)}</a> MER ${e.mer ?? "n/a"}%`).join(" · ")}</p>

  <h2 style="font-size:17px;margin:22px 0 6px">Where to buy</h2>
  <p style="margin:0 0 8px;font-size:12px;color:#5d6470">${d.referralCount ? "Links marked <strong>Referral link</strong> may earn us a commission at no cost to you. They never change the ranking." : "No referral links yet. Every link below goes to the platform's official site."}</p>
  ${bestLinks.map((r) => `<p style="margin:0 0 8px"><a href="${go(r.slug)}" style="display:inline-block;background:#f7931a;color:#fff;text-decoration:none;font-weight:700;padding:9px 14px;border-radius:8px;font-size:14px">Visit ${esc(r.name)} →</a> <span style="font-size:11px;color:#5d6470;border:1px solid #e6e3dc;border-radius:4px;padding:1px 5px">${linkLabel(r)}</span></p>`).join("\n")}

  ${d.unranked.length ? `<p style="margin:14px 0 0;font-size:12px;color:#5d6470">Not ranked (spread not published): ${d.unranked.map((u) => `<a href="${PUBLIC_SITE}/platforms/${u.slug}" style="color:#5d6470">${esc(u.name)}</a>`).join(", ")}.</p>` : ""}
</td></tr>
<tr><td style="padding:14px 20px;border-top:1px solid #e6e3dc;font-size:11px;color:#5d6470;line-height:1.5">
  ${footerHtml(o)}
</td></tr>
</table></td></tr></table></body></html>`;
}

export function renderText(d: IssueData, o: RenderOptions = {}): string {
  const lines: string[] = [];
  lines.push(`🦶 Satsquatch — The Monday report — ${d.dateLabel}`, "");
  if (d.oneTimeBest) lines.push(`Best price this week: ${d.oneTimeBest.name}, ${d.oneTimeBest.sats} sats for C$100 (cost ${d.oneTimeBest.cost}).`);
  if (d.btcCad) lines.push(`1 BTC ≈ ${fmtCad(d.btcCad, 0)}`);
  lines.push("", "C$100, one-time buy:");
  d.oneTime.forEach((r, i) => lines.push(`${i + 1}. ${r.name}: ${r.sats} sats (${r.cost}) — ${r.basis}`));
  lines.push("", "Weekly buys (C$100/week):");
  d.weekly.forEach((r, i) => lines.push(`${i + 1}. ${r.name}: ${r.sats} sats/buy, yearly fees ${r.yearly ?? "—"}`));
  lines.push("", "Quick take: " + d.commentary);
  lines.push("", "Fee & promo changes: " + (d.feeChanges.length ? d.feeChanges.map((f) => `${f.name}: ${f.text}`).join("; ") : "No verified changes this week."));
  lines.push("", "Bitcoin ETFs: " + d.etfs.map((e) => `${e.ticker} MER ${e.mer}%`).join(" · "));
  lines.push("", "Where to buy" + (d.referralCount ? " (links marked referral may earn us a commission):" : " (official site links, no referral links yet):"));
  d.oneTime.slice(0, 3).forEach((r) => lines.push(`- ${r.name} [${linkLabel(r)}]: ${go(r.slug)}`));
  lines.push("", `Calculator: ${PUBLIC_SITE}/calculator`, "", "Not financial advice.");
  lines.push(o.unsubscribeUrl ? `Unsubscribe in one click: ${o.unsubscribeUrl}` : 'To unsubscribe, reply with "unsubscribe".');
  const addr = postalAddress();
  if (addr) lines.push(`${SITE_POSTAL_PREFIX}${addr}`);
  return lines.join("\n");
}

export async function saveIssue(issue: { data: IssueData; subject: string; preheader: string; html: string; text: string }) {
  const rows = await q(
    `INSERT INTO newsletter_issues (issue_key, subject, preheader, html, text_body, data) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (issue_key) DO UPDATE SET subject=EXCLUDED.subject, preheader=EXCLUDED.preheader, html=EXCLUDED.html, text_body=EXCLUDED.text_body, data=EXCLUDED.data, updated_at=now()
     RETURNING id, issue_key`,
    [issue.data.issueKey, issue.subject, issue.preheader, issue.html, issue.text, JSON.stringify(issue.data)]
  );
  return rows[0];
}

export async function logSend(issueKey: string, mode: string, recipient: string | null, status: string, providerId: string | null, detail: string | null) {
  try {
    await q("INSERT INTO newsletter_sends (issue_key, mode, recipient, status, provider_id, detail) VALUES ($1,$2,$3,$4,$5,$6)", [issueKey, mode, recipient, status, providerId, detail?.slice(0, 1000) ?? null]);
  } catch (e) {
    console.error("[newsletter:log]", e instanceof Error ? e.message : e);
  }
}
