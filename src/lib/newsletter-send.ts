// Sending + guards for the Monday newsletter.
// Rules:
//  - "test"  : sends ONE email to TEST_RECIPIENT (the Resend account owner) only. Always allowed if a Resend key exists.
//              Uses NEWSLETTER_FROM when that address is on a domain verified in Resend, otherwise the resend.dev test sender.
//  - "audience": sends to every active signup via a Resend broadcast. BLOCKED unless ALL of these hold:
//      1. Resend reports at least one verified domain (checked live via GET /domains),
//      2. NEWSLETTER_FROM is set on that verified domain (not @resend.dev),
//      3. env NEWSLETTER_AUDIENCE_SENDS_ENABLED === "true",
//      4. the request carries confirm === "SEND TO AUDIENCE",
//      5. NEWSLETTER_POSTAL_ADDRESS is non-empty (CASL mailing address).
//    When allowed, the route calls sendIssueToAudience() in ./newsletter-audience.
import { TEST_RECIPIENT, TEST_SENDER } from "./newsletter";

export type SendMode = "dry-run" | "test" | "audience";

export interface GuardResult { allowed: boolean; reasons: string[]; sender: string; verifiedDomains: string[] }

export async function verifiedDomains(apiKey: string): Promise<string[]> {
  try {
    const r = await fetch("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${apiKey}` } });
    if (!r.ok) return [];
    const j = (await r.json()) as { data?: { name: string; status: string }[] };
    return (j.data ?? []).filter((d) => d.status === "verified").map((d) => d.name.toLowerCase());
  } catch {
    return [];
  }
}

export function fromDomainOf(from: string): string {
  return from.match(/@([^\s>]+)/)?.[1]?.toLowerCase() ?? "";
}

/** True if `from` is an address on a verified domain (exact match or a subdomain of a verified domain). */
export function fromOnVerifiedDomain(from: string, domains: string[]): boolean {
  const d = fromDomainOf(from);
  if (!d || d.endsWith("resend.dev")) return false;
  return domains.some((v) => d === v || d.endsWith("." + v));
}

export async function guardSend(mode: SendMode, opts: { to?: string; confirm?: string } = {}): Promise<GuardResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const reasons: string[] = [];
  if (mode === "dry-run") return { allowed: true, reasons, sender: TEST_SENDER, verifiedDomains: [] };
  if (!apiKey) reasons.push("RESEND_API_KEY is not set");

  if (mode === "test") {
    const to = (opts.to ?? TEST_RECIPIENT).trim().toLowerCase();
    if (to !== TEST_RECIPIENT) reasons.push(`test sends are only allowed to ${TEST_RECIPIENT}`);
    const domains = apiKey ? await verifiedDomains(apiKey) : [];
    const from = (process.env.NEWSLETTER_FROM || "").trim();
    const sender = from && fromOnVerifiedDomain(from, domains) ? from : TEST_SENDER;
    return { allowed: reasons.length === 0, reasons, sender, verifiedDomains: domains };
  }

  // audience
  const domains = apiKey ? await verifiedDomains(apiKey) : [];
  const from = (process.env.NEWSLETTER_FROM || "").trim();
  const fromDomain = fromDomainOf(from);
  if (domains.length === 0) reasons.push("no verified sending domain in Resend (using the test sender, which only delivers to the account owner)");
  if (!from || fromDomain.endsWith("resend.dev")) reasons.push("NEWSLETTER_FROM is not set to an address on a verified domain");
  else if (!domains.includes(fromDomain) && !fromOnVerifiedDomain(from, domains)) reasons.push(`NEWSLETTER_FROM domain ${fromDomain} is not verified in Resend`);
  if (process.env.NEWSLETTER_AUDIENCE_SENDS_ENABLED !== "true") reasons.push("NEWSLETTER_AUDIENCE_SENDS_ENABLED is not 'true'");
  if (opts.confirm !== "SEND TO AUDIENCE") reasons.push('missing confirm: "SEND TO AUDIENCE"');
  if (!(process.env.NEWSLETTER_POSTAL_ADDRESS || "").trim()) reasons.push("NEWSLETTER_POSTAL_ADDRESS is empty (CASL requires the sender's mailing address in every issue)");
  return { allowed: reasons.length === 0, reasons, sender: from || TEST_SENDER, verifiedDomains: domains };
}

export interface OutgoingEmail { from: string; to: string; subject: string; html: string; text: string; headers?: Record<string, string> }

export async function sendViaResend(msg: OutgoingEmail): Promise<{ ok: boolean; id?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY missing" };
  // Hard safety net: nothing in this codebase may email anyone except the test recipient until audience sending is wired and approved.
  if (msg.to.trim().toLowerCase() !== TEST_RECIPIENT) return { ok: false, error: `refusing to send to anyone other than ${TEST_RECIPIENT}` };
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(msg),
  });
  const j = (await r.json().catch(() => ({}))) as { id?: string; message?: string };
  return r.ok ? { ok: true, id: j.id } : { ok: false, error: `resend ${r.status}: ${j.message ?? ""}` };
}

export async function resendEmailStatus(id: string): Promise<string | null> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  const r = await fetch(`https://api.resend.com/emails/${id}`, { headers: { Authorization: `Bearer ${apiKey}` } });
  if (!r.ok) return null;
  const j = (await r.json()) as { last_event?: string };
  return j.last_event ?? null;
}
