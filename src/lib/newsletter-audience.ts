// Audience sending for the Monday newsletter (Resend batch API).
//
// Sends the issue to ACTIVE subscribers only (signups.status = 'active'), one personalized email each:
// its own signed unsubscribe link in the footer plus List-Unsubscribe / List-Unsubscribe-Post headers.
// Only called after guardSend("audience") passes (verified domain, NEWSLETTER_FROM, flag, confirm, postal address).
//
// Idempotency: every (issue_key, signup_id) pair gets exactly one row in newsletter_recipient_sends.
//   pending  -> claimed (atomic UPDATE ... RETURNING, so concurrent runs can't claim the same row)
//   claimed  -> sent    (Resend accepted the batch)
//   claimed  -> failed  (Resend rejected the batch with a 4xx, so nothing was sent; retried on the next run)
//   claimed  -> unknown (network error / 5xx: delivery uncertain, NEVER retried automatically)
// A retry therefore only picks up 'pending'/'failed' rows and can never double-send.
//
// Limits (Resend free plan): 100 emails/day, 3,000/month. Each batch holds at most 100 emails.
// The daily budget reserves DAILY_RESERVE emails for test sends.
import { q } from "./db";
import { renderHtml, renderText, type IssueData } from "./newsletter";
import { unsubscribeUrl, listUnsubscribeHeaders, postalAddress } from "./unsubscribe";

export const RESEND_BATCH_MAX = 100;
export const DAILY_LIMIT = 100;
export const MONTHLY_LIMIT = 3000;
export const DAILY_RESERVE = 5;

export interface Recipient { signup_id: number; email: string }
export interface OutgoingEmail { from: string; to: string; subject: string; html: string; text: string; headers?: Record<string, string> }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface AudienceDeps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query: <T = any>(text: string, params?: unknown[]) => Promise<T[]>;
  fetch: typeof fetch;
  apiKey: string | undefined;
}

export interface AudienceResult {
  ok: boolean;
  issue_key: string;
  active_subscribers: number;
  sent: number;
  failed: number;
  unknown: number;
  skipped_unsubscribed_after_claim: number;
  remaining: number;
  batches: number;
  daily_budget: number;
  note?: string;
  errors: string[];
}

export async function ensureRecipientTable(query: AudienceDeps["query"] = q) {
  await query(`CREATE TABLE IF NOT EXISTS newsletter_recipient_sends (
    issue_key TEXT NOT NULL,
    signup_id INTEGER NOT NULL,
    email TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','claimed','sent','failed','unknown','skipped')),
    provider_id TEXT,
    detail TEXT,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (issue_key, signup_id)
  )`);
}

/** How many more emails may go out today, respecting the daily and monthly free-plan limits. */
export async function remainingBudget(query: AudienceDeps["query"] = q): Promise<{ budget: number; sentToday: number; sentMonth: number }> {
  const rows = await query<{ today: number; month: number }>(`
    SELECT
      ((SELECT count(*) FROM newsletter_recipient_sends WHERE status IN ('sent','claimed','unknown') AND updated_at > now() - interval '24 hours')
       + (SELECT count(*) FROM newsletter_sends WHERE status = 'sent' AND created_at > now() - interval '24 hours'))::int AS today,
      ((SELECT count(*) FROM newsletter_recipient_sends WHERE status IN ('sent','claimed','unknown') AND updated_at > now() - interval '30 days')
       + (SELECT count(*) FROM newsletter_sends WHERE status = 'sent' AND created_at > now() - interval '30 days'))::int AS month`);
  const sentToday = Number(rows[0]?.today ?? 0);
  const sentMonth = Number(rows[0]?.month ?? 0);
  const budget = Math.max(0, Math.min(DAILY_LIMIT - DAILY_RESERVE - sentToday, MONTHLY_LIMIT - sentMonth));
  return { budget, sentToday, sentMonth };
}

export function buildRecipientEmail(issue: { data: IssueData; subject: string; preheader: string }, from: string, r: Recipient): OutgoingEmail {
  const url = unsubscribeUrl(r.signup_id);
  return {
    from,
    to: r.email,
    subject: issue.subject,
    html: renderHtml(issue.data, issue.preheader, { unsubscribeUrl: url }),
    text: renderText(issue.data, { unsubscribeUrl: url }),
    headers: listUnsubscribeHeaders(url),
  };
}

export function chunk<T>(items: T[], size = RESEND_BATCH_MAX): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

type BatchOutcome = { kind: "sent"; ids: (string | null)[] } | { kind: "failed"; error: string } | { kind: "unknown"; error: string };

export async function sendBatch(emails: OutgoingEmail[], idempotencyKey: string, deps: Pick<AudienceDeps, "fetch" | "apiKey">): Promise<BatchOutcome> {
  if (!deps.apiKey) return { kind: "failed", error: "RESEND_API_KEY missing" };
  if (emails.length === 0) return { kind: "sent", ids: [] };
  if (emails.length > RESEND_BATCH_MAX) return { kind: "failed", error: `batch too large (${emails.length})` };
  let r: Response;
  try {
    r = await deps.fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: `Bearer ${deps.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(emails),
    });
  } catch (e) {
    return { kind: "unknown", error: `network error: ${e instanceof Error ? e.message : String(e)}` };
  }
  const j = (await r.json().catch(() => ({}))) as { data?: { id?: string }[]; message?: string };
  if (r.ok) return { kind: "sent", ids: emails.map((_, i) => j.data?.[i]?.id ?? null) };
  // 4xx = rejected before sending (validation, auth, quota, rate limit). 5xx = uncertain.
  if (r.status >= 400 && r.status < 500) return { kind: "failed", error: `resend ${r.status}: ${j.message ?? ""}` };
  return { kind: "unknown", error: `resend ${r.status}: ${j.message ?? ""}` };
}

export async function sendIssueToAudience(
  issue: { data: IssueData; subject: string; preheader: string },
  from: string,
  deps: AudienceDeps = { query: q, fetch: (...a) => fetch(...a), apiKey: process.env.RESEND_API_KEY },
): Promise<AudienceResult> {
  const issueKey = issue.data.issueKey;
  const result: AudienceResult = { ok: false, issue_key: issueKey, active_subscribers: 0, sent: 0, failed: 0, unknown: 0, skipped_unsubscribed_after_claim: 0, remaining: 0, batches: 0, daily_budget: 0, errors: [] };
  if (!postalAddress()) { result.errors.push("NEWSLETTER_POSTAL_ADDRESS is empty (CASL requires a mailing address)"); return result; }
  const { query } = deps;
  await ensureRecipientTable(query);

  // Register every currently active subscriber for this issue (existing rows are left untouched).
  await query(
    `INSERT INTO newsletter_recipient_sends (issue_key, signup_id, email)
     SELECT $1, id, email FROM signups WHERE status = 'active'
     ON CONFLICT (issue_key, signup_id) DO NOTHING`,
    [issueKey],
  );
  const active = await query<{ n: number }>("SELECT count(*)::int AS n FROM signups WHERE status = 'active'");
  result.active_subscribers = Number(active[0]?.n ?? 0);

  const { budget } = await remainingBudget(query);
  result.daily_budget = budget;

  if (budget > 0) {
    // Atomically claim up to `budget` rows that still need sending.
    const claimed = await query<Recipient>(
      `UPDATE newsletter_recipient_sends SET status = 'claimed', attempts = attempts + 1, updated_at = now()
       WHERE (issue_key, signup_id) IN (
         SELECT issue_key, signup_id FROM newsletter_recipient_sends
         WHERE issue_key = $1 AND status IN ('pending', 'failed')
         ORDER BY signup_id LIMIT $2
       ) AND status IN ('pending', 'failed')
       RETURNING signup_id, email`,
      [issueKey, budget],
    );

    // Re-check right before sending: skip anyone who unsubscribed since the rows were created.
    const ids = claimed.map((c) => Number(c.signup_id));
    const stillActive = ids.length
      ? new Set((await query<{ id: number }>("SELECT id FROM signups WHERE status = 'active' AND id = ANY($1::int[])", [ids])).map((r) => Number(r.id)))
      : new Set<number>();
    const toSend: Recipient[] = [];
    for (const c of claimed) {
      const rec = { signup_id: Number(c.signup_id), email: c.email };
      if (stillActive.has(rec.signup_id)) toSend.push(rec);
      else {
        await query("UPDATE newsletter_recipient_sends SET status = 'skipped', detail = 'unsubscribed before send', updated_at = now() WHERE issue_key = $1 AND signup_id = $2", [issueKey, rec.signup_id]);
        result.skipped_unsubscribed_after_claim++;
      }
    }
    toSend.sort((a, b) => a.signup_id - b.signup_id);

    for (const batch of chunk(toSend)) {
      result.batches++;
      const attempts = await query<{ m: number }>("SELECT COALESCE(max(attempts),1)::int AS m FROM newsletter_recipient_sends WHERE issue_key = $1 AND signup_id = ANY($2::int[])", [issueKey, batch.map((b) => b.signup_id)]);
      const idem = `satsquatch/${issueKey}/${batch[0].signup_id}-${batch[batch.length - 1].signup_id}/n${batch.length}/a${attempts[0]?.m ?? 1}`;
      const emails = batch.map((r) => buildRecipientEmail(issue, from, r));
      const outcome = await sendBatch(emails, idem, deps);
      const batchIds = batch.map((b) => b.signup_id);
      if (outcome.kind === "sent") {
        for (let i = 0; i < batch.length; i++) {
          await query("UPDATE newsletter_recipient_sends SET status = 'sent', provider_id = $3, detail = NULL, updated_at = now() WHERE issue_key = $1 AND signup_id = $2", [issueKey, batch[i].signup_id, outcome.ids[i]]);
        }
        result.sent += batch.length;
      } else {
        const status = outcome.kind === "failed" ? "failed" : "unknown";
        await query("UPDATE newsletter_recipient_sends SET status = $3, detail = $4, updated_at = now() WHERE issue_key = $1 AND signup_id = ANY($2::int[])", [issueKey, batchIds, status, outcome.error.slice(0, 500)]);
        if (status === "failed") result.failed += batch.length; else result.unknown += batch.length;
        result.errors.push(outcome.error);
      }
    }
  }

  const rem = await query<{ status: string; n: number }>("SELECT status, count(*)::int AS n FROM newsletter_recipient_sends WHERE issue_key = $1 GROUP BY status", [issueKey]);
  const by = Object.fromEntries(rem.map((r) => [r.status, Number(r.n)]));
  result.remaining = (by.pending ?? 0) + (by.failed ?? 0);
  if (result.remaining > 0) result.note = `${result.remaining} recipient(s) still to send (daily limit). Run again later; already-sent recipients are skipped.`;
  if ((by.unknown ?? 0) > 0) result.note = (result.note ? result.note + " " : "") + `${by.unknown} recipient(s) have uncertain delivery (status 'unknown') and need a manual check; they are not retried automatically.`;
  result.ok = result.errors.length === 0;
  return result;
}
