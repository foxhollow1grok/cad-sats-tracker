// One-click unsubscribe (CASL) for the Monday newsletter.
// Links are signed per subscriber: token = base64url(signup id) + "." + base64url(HMAC-SHA256(secret, "unsub:v1:" + id)).
// Secret: UNSUBSCRIBE_SECRET if set, otherwise ADMIN_TOKEN (already present in every environment).
import { createHmac, timingSafeEqual } from "node:crypto";
import { q, hasDb, logError } from "./db";

export const PUBLIC_SITE_URL = "https://satsquatch.ca";

function secret(): string {
  return (process.env.UNSUBSCRIBE_SECRET || process.env.ADMIN_TOKEN || "").trim();
}

function mac(id: number, key: string): string {
  return createHmac("sha256", key).update(`unsub:v1:${id}`).digest("base64url");
}

export function signUnsubscribeToken(id: number, key = secret()): string {
  if (!key) throw new Error("unsubscribe secret missing (UNSUBSCRIBE_SECRET / ADMIN_TOKEN)");
  return `${Buffer.from(String(id)).toString("base64url")}.${mac(id, key)}`;
}

/** Returns the signup id if the token is well-formed and the signature matches, else null. */
export function verifyUnsubscribeToken(token: string | null | undefined, key = secret()): number | null {
  if (!token || !key || token.length > 200) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const idStr = Buffer.from(parts[0], "base64url").toString("utf8");
  if (!/^[1-9]\d{0,9}$/.test(idStr)) return null;
  const id = Number(idStr);
  const expected = Buffer.from(mac(id, key));
  const given = Buffer.from(parts[1]);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return id;
}

export function unsubscribeUrl(id: number, key?: string): string {
  return `${PUBLIC_SITE_URL}/unsubscribe?t=${encodeURIComponent(signUnsubscribeToken(id, key))}`;
}

export interface UnsubResult { ok: boolean; found: boolean; email?: string; alreadyUnsubscribed?: boolean; provider: "unsubscribed" | "removed" | "not-found" | "skipped" | "error" }

/** Marks the signup unsubscribed in Neon and unsubscribes (or removes) the contact in the Resend audience. Idempotent. */
export async function unsubscribeSignup(id: number): Promise<UnsubResult> {
  if (!hasDb()) return { ok: false, found: false, provider: "skipped" };
  const rows = await q<{ id: number; email: string; status: string }>("SELECT id, email, status FROM signups WHERE id = $1", [id]);
  if (!rows.length) return { ok: true, found: false, provider: "skipped" };
  const row = rows[0];
  const already = row.status === "unsubscribed";
  if (!already) {
    await q("UPDATE signups SET status = 'unsubscribed', unsubscribed_at = now() WHERE id = $1", [id]);
  }
  const provider = await unsubscribeProviderContact(row.email);
  return { ok: provider !== "error", found: true, email: row.email, alreadyUnsubscribed: already, provider };
}

export async function unsubscribeProviderContact(email: string): Promise<UnsubResult["provider"]> {
  const key = process.env.RESEND_API_KEY;
  const aud = process.env.RESEND_AUDIENCE_ID;
  if (!key || !aud) return "skipped";
  const base = `https://api.resend.com/audiences/${aud}/contacts/${encodeURIComponent(email)}`;
  const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  try {
    const r = await fetch(base, { method: "PATCH", headers, body: JSON.stringify({ unsubscribed: true }) });
    if (r.ok) return "unsubscribed";
    if (r.status === 404) return "not-found";
    // Fall back to removing the contact entirely.
    const d = await fetch(base, { method: "DELETE", headers });
    if (d.ok) return "removed";
    if (d.status === 404) return "not-found";
    await logError("unsubscribe:provider", `patch ${r.status}, delete ${d.status}`);
    return "error";
  } catch (e) {
    await logError("unsubscribe:provider", e);
    return "error";
  }
}

/** Active subscribers only: audience sends must skip anyone unsubscribed. */
export async function activeSubscriberEmails(): Promise<string[]> {
  const rows = await q<{ email: string }>("SELECT email FROM signups WHERE status = 'active' ORDER BY id");
  return rows.map((r) => r.email);
}

/** Look up (or create) the signup id for an email, used to personalize a test issue. */
export async function signupIdForEmail(email: string): Promise<number | null> {
  const rows = await q<{ id: number }>("SELECT id FROM signups WHERE email = $1", [email.trim().toLowerCase()]);
  return rows[0]?.id ?? null;
}

export function listUnsubscribeHeaders(url: string): Record<string, string> {
  return { "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
}

/** CASL requires the sender's mailing address in commercial electronic messages. Only rendered if configured. */
export function postalAddress(): string | null {
  const a = (process.env.NEWSLETTER_POSTAL_ADDRESS || "").trim();
  return a || null;
}
