import { test } from "node:test";
import assert from "node:assert/strict";
import { guardSend } from "../src/lib/newsletter-send";

const realFetch = globalThis.fetch;
function mockDomains(domains: { name: string; status: string }[]) {
  globalThis.fetch = (async () => new Response(JSON.stringify({ data: domains }), { status: 200 })) as typeof fetch;
}

test("test sends are only allowed to the owner test address", async () => {
  process.env.RESEND_API_KEY = "re_test_dummy";
  assert.equal((await guardSend("test")).allowed, true);
  assert.equal((await guardSend("test", { to: "FOXHOLLOW@mail.grokbot.com" })).allowed, true);
  const other = await guardSend("test", { to: "someone@example.com" });
  assert.equal(other.allowed, false);
});

test("audience sends are blocked when no verified domain exists", async () => {
  process.env.RESEND_API_KEY = "re_test_dummy";
  process.env.NEWSLETTER_AUDIENCE_SENDS_ENABLED = "true";
  process.env.NEWSLETTER_FROM = "Satsquatch <hello@satsquatch.ca>";
  mockDomains([]);
  const g = await guardSend("audience", { confirm: "SEND TO AUDIENCE" });
  assert.equal(g.allowed, false);
  assert.ok(g.reasons.some((r) => r.includes("no verified sending domain")));
});

test("audience sends are blocked without flag or confirmation even with verified domain", async () => {
  process.env.RESEND_API_KEY = "re_test_dummy";
  mockDomains([{ name: "satsquatch.ca", status: "verified" }]);
  delete process.env.NEWSLETTER_AUDIENCE_SENDS_ENABLED;
  const g = await guardSend("audience", { confirm: "SEND TO AUDIENCE" });
  assert.equal(g.allowed, false);
  process.env.NEWSLETTER_AUDIENCE_SENDS_ENABLED = "true";
  assert.equal((await guardSend("audience")).allowed, false);
  delete process.env.NEWSLETTER_POSTAL_ADDRESS;
  const noAddr = await guardSend("audience", { confirm: "SEND TO AUDIENCE" });
  assert.equal(noAddr.allowed, false);
  assert.ok(noAddr.reasons.some((r) => r.includes("NEWSLETTER_POSTAL_ADDRESS")));
  process.env.NEWSLETTER_POSTAL_ADDRESS = "PO Box 1, Example City";
  assert.equal((await guardSend("audience", { confirm: "SEND TO AUDIENCE" })).allowed, true);
  delete process.env.NEWSLETTER_POSTAL_ADDRESS;
  process.env.NEWSLETTER_FROM = "Satsquatch <onboarding@resend.dev>";
  assert.equal((await guardSend("audience", { confirm: "SEND TO AUDIENCE" })).allowed, false);
  globalThis.fetch = realFetch;
});
