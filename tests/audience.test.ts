import { test } from "node:test";
import assert from "node:assert/strict";
import { sendIssueToAudience, buildRecipientEmail, chunk, sendBatch, type AudienceDeps } from "../src/lib/newsletter-audience";
import { verifyUnsubscribeToken } from "../src/lib/unsubscribe";
import type { IssueData } from "../src/lib/newsletter";

const data: IssueData = {
  issueKey: "2026-12-14", dateLabel: "Monday, December 14, 2026", btcCad: 120000,
  oneTime: [{ name: "NDAX", slug: "ndax", sats: "157,413", cost: "0.2%", basis: "Live", live: true, referral: false }],
  oneTimeBest: { name: "NDAX", slug: "ndax", sats: "157,413", cost: "0.2%", basis: "Live", live: true, referral: false },
  weekly: [], weeklyBest: null, unranked: [], etfs: [], feeChanges: [], commentary: "Test.", referralCount: 0,
};
const issue = { data, subject: "Satsquatch Monday report: test", preheader: "pre" };
const FROM = "Satsquatch <report@satsquatch.ca>";

// In-memory stand-in for Neon that understands the queries used by the audience sender.
function fakeDb(signups: { id: number; email: string; status: string }[]) {
  const rows = new Map<string, { issue_key: string; signup_id: number; email: string; status: string; attempts: number; provider_id: string | null; detail: string | null }>();
  const k = (i: string, s: number) => `${i}|${s}`;
  const query = (async (text: string, params: unknown[] = []) => {
    const t = text.replace(/\s+/g, " ").trim();
    if (t.startsWith("CREATE TABLE")) return [];
    if (t.startsWith("INSERT INTO newsletter_recipient_sends")) {
      for (const s of signups.filter((s) => s.status === "active")) if (!rows.has(k(params[0] as string, s.id))) rows.set(k(params[0] as string, s.id), { issue_key: params[0] as string, signup_id: s.id, email: s.email, status: "pending", attempts: 0, provider_id: null, detail: null });
      return [];
    }
    if (t.startsWith("SELECT count(*)::int AS n FROM signups")) return [{ n: signups.filter((s) => s.status === "active").length }];
    if (t.startsWith("SELECT ((SELECT count(*) FROM newsletter_recipient_sends")) return [{ today: [...rows.values()].filter((r) => ["sent", "claimed", "unknown"].includes(r.status)).length, month: 0 }];
    if (t.startsWith("UPDATE newsletter_recipient_sends SET status = 'claimed'")) {
      const cands = [...rows.values()].filter((r) => r.issue_key === params[0] && ["pending", "failed"].includes(r.status)).sort((a, b) => a.signup_id - b.signup_id).slice(0, params[1] as number);
      for (const r of cands) { r.status = "claimed"; r.attempts++; }
      return cands.map((r) => ({ signup_id: r.signup_id, email: r.email }));
    }
    if (t.startsWith("SELECT id FROM signups WHERE status = 'active' AND id = ANY")) return signups.filter((s) => s.status === "active" && (params[0] as number[]).includes(s.id)).map((s) => ({ id: s.id }));
    if (t.includes("SET status = 'skipped'")) { rows.get(k(params[0] as string, params[1] as number))!.status = "skipped"; return []; }
    if (t.startsWith("SELECT COALESCE(max(attempts)")) return [{ m: Math.max(...[...rows.values()].filter((r) => (params[1] as number[]).includes(r.signup_id)).map((r) => r.attempts)) }];
    if (t.includes("SET status = 'sent'")) { const r = rows.get(k(params[0] as string, params[1] as number))!; r.status = "sent"; r.provider_id = params[2] as string; return []; }
    if (t.includes("SET status = $3")) { for (const r of rows.values()) if (r.issue_key === params[0] && (params[1] as number[]).includes(r.signup_id)) { r.status = params[2] as string; r.detail = params[3] as string; } return []; }
    if (t.startsWith("SELECT status, count(*)::int AS n FROM newsletter_recipient_sends")) {
      const c: Record<string, number> = {};
      for (const r of rows.values()) if (r.issue_key === params[0]) c[r.status] = (c[r.status] ?? 0) + 1;
      return Object.entries(c).map(([status, n]) => ({ status, n }));
    }
    throw new Error("unexpected query: " + t);
  }) as AudienceDeps["query"];
  return { query, rows, signups };
}

function fakeResend(behaviour: (call: number) => "ok" | "4xx" | "5xx" | "throw" = () => "ok") {
  const calls: { emails: { to: string; html: string; text: string; headers?: Record<string, string> }[]; idem: string | null }[] = [];
  const f = (async (url: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(String(url), "https://api.resend.com/emails/batch");
    const emails = JSON.parse(String(init?.body));
    const idem = new Headers(init?.headers).get("Idempotency-Key");
    calls.push({ emails, idem });
    const b = behaviour(calls.length);
    if (b === "throw") throw new Error("socket hang up");
    if (b === "4xx") return new Response(JSON.stringify({ message: "rate limited" }), { status: 429 });
    if (b === "5xx") return new Response(JSON.stringify({ message: "oops" }), { status: 500 });
    return new Response(JSON.stringify({ data: emails.map((_: unknown, i: number) => ({ id: `id_${calls.length}_${i}` })) }), { status: 200 });
  }) as typeof fetch;
  return { f, calls };
}

function setup() {
  process.env.ADMIN_TOKEN = "test-admin-token";
  process.env.NEWSLETTER_POSTAL_ADDRESS = "PO Box 1, Example City";
}

test("each recipient email has its own signed unsubscribe link and List-Unsubscribe headers", () => {
  setup();
  const a = buildRecipientEmail(issue, FROM, { signup_id: 3, email: "a@example.com" });
  const b = buildRecipientEmail(issue, FROM, { signup_id: 4, email: "b@example.com" });
  const linkA = a.headers!["List-Unsubscribe"].slice(1, -1);
  const linkB = b.headers!["List-Unsubscribe"].slice(1, -1);
  assert.notEqual(linkA, linkB);
  assert.equal(verifyUnsubscribeToken(new URL(linkA).searchParams.get("t")), 3);
  assert.equal(verifyUnsubscribeToken(new URL(linkB).searchParams.get("t")), 4);
  assert.equal(a.headers!["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  assert.ok(a.html.includes(linkA) && a.text.includes(linkA));
  assert.ok(!a.html.includes(linkB));
  assert.ok(a.html.includes("PO Box 1, Example City"));
  assert.equal(a.to, "a@example.com");
});

test("chunk respects the 100-per-batch limit", () => {
  assert.deepEqual(chunk(Array.from({ length: 250 }, (_, i) => i)).map((c) => c.length), [100, 100, 50]);
});

test("sends only to active subscribers and a retry does not double-send", async () => {
  setup();
  const db = fakeDb([
    { id: 1, email: "one@example.com", status: "active" },
    { id: 2, email: "gone@example.com", status: "unsubscribed" },
    { id: 3, email: "three@example.com", status: "active" },
  ]);
  const rs = fakeResend();
  const deps: AudienceDeps = { query: db.query, fetch: rs.f, apiKey: "re_test" };
  const r1 = await sendIssueToAudience(issue, FROM, deps);
  assert.equal(r1.ok, true);
  assert.equal(r1.sent, 2);
  assert.deepEqual(rs.calls[0].emails.map((e) => e.to).sort(), ["one@example.com", "three@example.com"]);
  assert.ok(rs.calls[0].idem);
  const r2 = await sendIssueToAudience(issue, FROM, deps);
  assert.equal(r2.sent, 0);
  assert.equal(rs.calls.length, 1, "no second batch on retry");
  assert.equal([...db.rows.values()].filter((r) => r.status === "sent").length, 2);
  assert.ok([...db.rows.values()].every((r) => r.provider_id));
});

test("a 4xx rejection is retried later; a 5xx or network error is never retried automatically", async () => {
  setup();
  const db = fakeDb([{ id: 1, email: "one@example.com", status: "active" }]);
  let rs = fakeResend((n) => (n === 1 ? "4xx" : "ok"));
  let r = await sendIssueToAudience(issue, FROM, { query: db.query, fetch: rs.f, apiKey: "re_test" });
  assert.equal(r.failed, 1);
  assert.equal(r.ok, false);
  r = await sendIssueToAudience(issue, FROM, { query: db.query, fetch: rs.f, apiKey: "re_test" });
  assert.equal(r.sent, 1);

  const db2 = fakeDb([{ id: 1, email: "one@example.com", status: "active" }]);
  rs = fakeResend(() => "throw");
  r = await sendIssueToAudience(issue, FROM, { query: db2.query, fetch: rs.f, apiKey: "re_test" });
  assert.equal(r.unknown, 1);
  r = await sendIssueToAudience(issue, FROM, { query: db2.query, fetch: rs.f, apiKey: "re_test" });
  assert.equal(r.sent, 0);
  assert.equal(rs.calls.length, 1, "unknown rows are not retried");
  assert.ok(r.note?.includes("unknown"));
});

test("daily budget caps a run and the rest goes out on the next run without duplicates", async () => {
  setup();
  const signups = Array.from({ length: 120 }, (_, i) => ({ id: i + 1, email: `u${i + 1}@example.com`, status: "active" }));
  const db = fakeDb(signups);
  const rs = fakeResend();
  const deps: AudienceDeps = { query: db.query, fetch: rs.f, apiKey: "re_test" };
  const r1 = await sendIssueToAudience(issue, FROM, deps);
  assert.equal(r1.sent, 95, "100/day minus 5 reserved for tests");
  assert.equal(r1.remaining, 25);
  // simulate the 24h window passing: sent rows age out of the budget
  const orig = db.query;
  const aged = (async (text: string, params?: unknown[]) => text.replace(/\s+/g, " ").trim().startsWith("SELECT ((SELECT count(*)") ? [{ today: 0, month: 0 }] : orig(text, params)) as AudienceDeps["query"];
  const r2 = await sendIssueToAudience(issue, FROM, { ...deps, query: aged });
  assert.equal(r2.sent, 25);
  assert.equal(r2.remaining, 0);
  const all = rs.calls.flatMap((c) => c.emails.map((e) => e.to));
  assert.equal(all.length, 120);
  assert.equal(new Set(all).size, 120, "nobody got the issue twice");
  assert.ok(rs.calls.every((c) => c.emails.length <= 100));
});

test("someone who unsubscribes after being queued is skipped", async () => {
  setup();
  const db = fakeDb([{ id: 1, email: "one@example.com", status: "active" }, { id: 2, email: "two@example.com", status: "active" }]);
  const rs = fakeResend();
  // first run with no budget so rows are queued as pending
  const noBudget = (async (text: string, params?: unknown[]) => text.replace(/\s+/g, " ").trim().startsWith("SELECT ((SELECT count(*)") ? [{ today: 95, month: 0 }] : db.query(text, params)) as AudienceDeps["query"];
  const r0 = await sendIssueToAudience(issue, FROM, { query: noBudget, fetch: rs.f, apiKey: "re_test" });
  assert.equal(r0.sent, 0);
  assert.equal(r0.remaining, 2);
  db.signups[1].status = "unsubscribed";
  const r1 = await sendIssueToAudience(issue, FROM, { query: db.query, fetch: rs.f, apiKey: "re_test" });
  assert.equal(r1.sent, 1);
  assert.equal(r1.skipped_unsubscribed_after_claim, 1);
  assert.deepEqual(rs.calls[0].emails.map((e) => e.to), ["one@example.com"]);
});

test("refuses to send when the postal address is missing", async () => {
  setup();
  delete process.env.NEWSLETTER_POSTAL_ADDRESS;
  const db = fakeDb([{ id: 1, email: "one@example.com", status: "active" }]);
  const rs = fakeResend();
  const r = await sendIssueToAudience(issue, FROM, { query: db.query, fetch: rs.f, apiKey: "re_test" });
  assert.equal(r.ok, false);
  assert.equal(rs.calls.length, 0);
});

test("batch payload is rejected when larger than 100", async () => {
  const rs = fakeResend();
  const emails = Array.from({ length: 101 }, (_, i) => ({ from: FROM, to: `u${i}@example.com`, subject: "s", html: "h", text: "t" }));
  const out = await sendBatch(emails, "k", { fetch: rs.f, apiKey: "re_test" });
  assert.equal(out.kind, "failed");
  assert.equal(rs.calls.length, 0);
});
