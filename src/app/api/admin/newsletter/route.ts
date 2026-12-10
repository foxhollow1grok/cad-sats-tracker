import { isAdmin, unauthorized } from "@/lib/admin";
import { buildIssue, saveIssue, logSend, TEST_RECIPIENT } from "@/lib/newsletter";
import { guardSend, sendViaResend, resendEmailStatus, type SendMode } from "@/lib/newsletter-send";

export const dynamic = "force-dynamic";

// GET  /api/admin/newsletter            → builds (and saves) this week's issue, returns JSON incl. html
// GET  /api/admin/newsletter?format=html → returns the rendered HTML issue
// Both require Authorization: Bearer $ADMIN_TOKEN.
export async function GET(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const url = new URL(req.url);
  const issue = await buildIssue(url.searchParams.get("issue") ?? undefined);
  await saveIssue(issue).catch(() => null);
  if (url.searchParams.get("format") === "html") return new Response(issue.html, { headers: { "content-type": "text/html; charset=utf-8" } });
  const audience = await guardSend("audience");
  return Response.json({ issue_key: issue.data.issueKey, subject: issue.subject, preheader: issue.preheader, data: issue.data, text: issue.text, html: issue.html, audience_send_allowed: audience.allowed, audience_block_reasons: audience.reasons });
}

// POST /api/admin/newsletter  body: { mode: "dry-run" | "test" | "audience", to?: string, confirm?: string, issue?: "YYYY-MM-DD" }
export async function POST(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { mode?: SendMode; to?: string; confirm?: string; issue?: string };
  const mode: SendMode = body.mode ?? "dry-run";
  if (!["dry-run", "test", "audience"].includes(mode)) return Response.json({ error: "mode must be dry-run | test | audience" }, { status: 400 });

  const issue = await buildIssue(body.issue);
  await saveIssue(issue).catch(() => null);
  const key = issue.data.issueKey;

  if (mode === "dry-run") {
    await logSend(key, mode, null, "generated", null, null);
    const audience = await guardSend("audience");
    return Response.json({ ok: true, mode, sent: false, issue_key: key, subject: issue.subject, preheader: issue.preheader, html: issue.html, text: issue.text, audience_send_allowed: audience.allowed, audience_block_reasons: audience.reasons });
  }

  if (mode === "test") {
    const g = await guardSend("test", { to: body.to });
    if (!g.allowed) {
      await logSend(key, mode, body.to ?? null, "blocked", null, g.reasons.join("; "));
      return Response.json({ ok: false, mode, sent: false, blocked: g.reasons }, { status: 403 });
    }
    const r = await sendViaResend({ from: g.sender, to: TEST_RECIPIENT, subject: `[TEST] ${issue.subject}`, html: issue.html, text: issue.text });
    await logSend(key, mode, TEST_RECIPIENT, r.ok ? "sent" : "error", r.id ?? null, r.error ?? null);
    const status = r.id ? await resendEmailStatus(r.id) : null;
    return Response.json({ ok: r.ok, mode, sent: r.ok, to: TEST_RECIPIENT, provider_id: r.id ?? null, provider_status: status, error: r.error ?? null, issue_key: key, subject: `[TEST] ${issue.subject}` }, { status: r.ok ? 200 : 502 });
  }

  // audience: always guarded
  const g = await guardSend("audience", { confirm: body.confirm });
  if (!g.allowed) {
    await logSend(key, mode, "audience", "blocked", null, g.reasons.join("; "));
    return Response.json({ ok: false, mode, sent: false, blocked: g.reasons }, { status: 403 });
  }
  // Guard passed (verified domain + flag + confirmation). Broadcast sending is intentionally not wired yet:
  await logSend(key, mode, "audience", "not-implemented", null, "guard passed but broadcast sending is not wired yet");
  return Response.json({ ok: false, mode, sent: false, note: "Audience guards passed, but broadcast sending is not wired up yet. Nothing was sent." }, { status: 501 });
}
