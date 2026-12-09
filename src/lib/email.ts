// Newsletter provider adapter. Today signups live only in our DB.
// To switch on Resend later: set RESEND_API_KEY and RESEND_AUDIENCE_ID (Vercel env vars) — nothing else changes.
export interface EmailProvider {
  name: string;
  addContact(email: string): Promise<{ ok: boolean; error?: string }>;
}

const dbOnly: EmailProvider = {
  name: "db-only",
  async addContact() { return { ok: true }; },
};

const resend = (apiKey: string, audienceId: string): EmailProvider => ({
  name: "resend",
  async addContact(email) {
    const r = await fetch(`https://api.resend.com/audiences/${audienceId}/contacts`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ email, unsubscribed: false }),
    });
    return r.ok ? { ok: true } : { ok: false, error: `resend ${r.status}` };
  },
});

export function emailProvider(): EmailProvider {
  const key = process.env.RESEND_API_KEY;
  const aud = process.env.RESEND_AUDIENCE_ID;
  return key && aud ? resend(key, aud) : dbOnly;
}
