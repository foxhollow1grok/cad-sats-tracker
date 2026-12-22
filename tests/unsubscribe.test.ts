import { test } from "node:test";
import assert from "node:assert/strict";
import { signUnsubscribeToken, verifyUnsubscribeToken, unsubscribeUrl, listUnsubscribeHeaders, unsubscribeSignup, activeSubscriberEmails, postalAddress } from "../src/lib/unsubscribe";
import { renderHtml, renderText, PUBLIC_SITE, type IssueData } from "../src/lib/newsletter";
import { guardSend, sendViaResend, fromOnVerifiedDomain } from "../src/lib/newsletter-send";

const KEY = "test-secret-key";

const data: IssueData = {
  issueKey: "2026-12-14", dateLabel: "Monday, December 14, 2026", btcCad: 120000,
  oneTime: [{ name: "NDAX", slug: "ndax", sats: "147,453", cost: "0.5%", basis: "Live", live: true, referral: false }],
  oneTimeBest: { name: "NDAX", slug: "ndax", sats: "147,453", cost: "0.5%", basis: "Live", live: true, referral: false },
  weekly: [], weeklyBest: null, unranked: [], etfs: [], feeChanges: [], commentary: "Test.", referralCount: 0,
};

test("unsubscribe tokens round-trip and reject tampering", () => {
  const t = signUnsubscribeToken(42, KEY);
  assert.equal(verifyUnsubscribeToken(t, KEY), 42);
  // different id with the original signature
  const forged = Buffer.from("43").toString("base64url") + "." + t.split(".")[1];
  assert.equal(verifyUnsubscribeToken(forged, KEY), null);
  // wrong secret
  assert.equal(verifyUnsubscribeToken(t, "other-secret"), null);
  // garbage
  for (const bad of ["", "abc", "a.b.c", "..", null, undefined, "x".repeat(300)]) assert.equal(verifyUnsubscribeToken(bad as string, KEY), null);
  // plain numeric id is not accepted
  assert.equal(verifyUnsubscribeToken("42", KEY), null);
});

test("unsubscribe URL points at satsquatch.ca and carries the signed token", () => {
  const u = new URL(unsubscribeUrl(7, KEY));
  assert.equal(u.origin, "https://satsquatch.ca");
  assert.equal(u.pathname, "/unsubscribe");
  assert.equal(verifyUnsubscribeToken(u.searchParams.get("t"), KEY), 7);
  const h = listUnsubscribeHeaders(u.toString());
  assert.equal(h["List-Unsubscribe"], `<${u.toString()}>`);
  assert.equal(h["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
});

test("newsletter footer has the signed one-click link, new domain, and no invented postal address", () => {
  delete process.env.NEWSLETTER_POSTAL_ADDRESS;
  assert.equal(PUBLIC_SITE, "https://satsquatch.ca");
  const url = unsubscribeUrl(7, KEY);
  const html = renderHtml(data, "pre", { unsubscribeUrl: url });
  assert.ok(html.includes(`href="${url}"`), "html footer link");
  assert.ok(html.includes("Unsubscribe in one click"));
  assert.ok(!html.includes("cad-sats-tracker.vercel.app"), "old domain gone");
  assert.ok(html.includes("satsquatch.ca"));
  const text = renderText(data, { unsubscribeUrl: url });
  assert.ok(text.includes(url));
  assert.ok(!/Woodbridge|Blvd/i.test(html + text));
  // preview without a link never tells readers to reply (satsquatch.ca has no inbound mail); it points to the one-click link
  for (const body of [renderHtml(data, "pre"), renderText(data), html, text]) assert.ok(!/reply/i.test(body), "no reply-to-unsubscribe wording");
  assert.ok(renderHtml(data, "pre").includes("one-click unsubscribe link"));
  // Alt 2 Showtime palette, and none of the old Bitcoin-orange
  assert.ok(html.includes("#111314") && html.includes("#253122") && html.includes("#C59F6B") && html.includes("#F37420"));
  assert.ok(!/#f7931a|#16181d|#fbfaf7/i.test(html), "old palette gone");
});

test("postal address line appears only when NEWSLETTER_POSTAL_ADDRESS is configured", () => {
  process.env.NEWSLETTER_POSTAL_ADDRESS = "PO Box 1, Example City";
  assert.equal(postalAddress(), "PO Box 1, Example City");
  assert.ok(renderHtml(data, "pre").includes("PO Box 1, Example City"));
  assert.ok(renderText(data).includes("PO Box 1, Example City"));
  delete process.env.NEWSLETTER_POSTAL_ADDRESS;
  assert.equal(postalAddress(), null);
  assert.ok(!renderHtml(data, "pre").includes("Satsquatch · "));
});

test("unsubscribe marks the signup unsubscribed and unsubscribes the Resend contact", async () => {
  process.env.DATABASE_URL = "postgres://user:pass@example.invalid/db";
  process.env.RESEND_API_KEY = "re_test_dummy";
  process.env.RESEND_AUDIENCE_ID = "aud_1";
  const calls: { url: string; method: string; body?: string }[] = [];
  let status = "active";
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    calls.push({ url, method, body: typeof init?.body === "string" ? init.body : undefined });
    if (url.includes("resend.com/audiences")) return new Response(JSON.stringify({ object: "contact" }), { status: 200 });
    // Neon HTTP endpoint: { query, params }
    const body = JSON.parse(String(init?.body ?? "{}")) as { query: string };
    if (/^SELECT id, email, status FROM signups/.test(body.query)) {
      return Response.json({ fields: [{ name: "id" }, { name: "email" }, { name: "status" }], rows: [["7", "throwaway@smoke-test.cadsats.dev", status]], rowCount: 1, command: "SELECT" });
    }
    if (/^UPDATE signups SET status = 'unsubscribed'/.test(body.query)) { status = "unsubscribed"; return Response.json({ fields: [], rows: [], rowCount: 1, command: "UPDATE" }); }
    if (/WHERE status = 'active'/.test(body.query)) return Response.json({ fields: [{ name: "email" }], rows: status === "active" ? [["throwaway@smoke-test.cadsats.dev"]] : [], rowCount: 0, command: "SELECT" });
    return Response.json({ fields: [], rows: [], rowCount: 0, command: "SELECT" });
  }) as typeof fetch;
  try {
    const r = await unsubscribeSignup(7);
    assert.equal(r.found, true);
    assert.equal(r.provider, "unsubscribed");
    assert.equal(status, "unsubscribed");
    const patch = calls.find((c) => c.url.includes("resend.com/audiences/aud_1/contacts/"));
    assert.ok(patch, "resend contact updated");
    assert.equal(patch!.method, "PATCH");
    assert.ok(patch!.body?.includes('"unsubscribed":true'));
    // idempotent second call
    const again = await unsubscribeSignup(7);
    assert.equal(again.alreadyUnsubscribed, true);
    // audience recipients skip unsubscribed people
    assert.deepEqual(await activeSubscriberEmails(), []);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("test sends use NEWSLETTER_FROM only when its domain is verified, and never go to anyone else", async () => {
  const realFetch = globalThis.fetch;
  process.env.RESEND_API_KEY = "re_test_dummy";
  globalThis.fetch = (async () => new Response(JSON.stringify({ data: [{ name: "satsquatch.ca", status: "verified" }] }), { status: 200 })) as typeof fetch;
  try {
    process.env.NEWSLETTER_FROM = "Satsquatch <report@satsquatch.ca>";
    assert.equal((await guardSend("test")).sender, "Satsquatch <report@satsquatch.ca>");
    process.env.NEWSLETTER_FROM = "Satsquatch <report@other.ca>";
    assert.equal((await guardSend("test")).sender, "Satsquatch <onboarding@resend.dev>");
    assert.equal(fromOnVerifiedDomain("X <a@send.satsquatch.ca>", ["satsquatch.ca"]), true);
    const r = await sendViaResend({ from: "Satsquatch <report@satsquatch.ca>", to: "someone@example.com", subject: "x", html: "x", text: "x" });
    assert.equal(r.ok, false);
    assert.ok(r.error?.includes("refusing"));
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.NEWSLETTER_FROM;
  }
});
