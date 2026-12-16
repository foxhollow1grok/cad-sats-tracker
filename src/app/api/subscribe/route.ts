import { q, logError } from "@/lib/db";
import { checkEmail, readBody, str } from "@/lib/validate";
import { emailProvider } from "@/lib/email";

export async function POST(req: Request) {
  try {
    const body = await readBody(req);
    if (str(body.website)) return Response.json({ ok: true }); // honeypot
    const chk = checkEmail(body.email);
    if (!chk.ok) return Response.json({ ok: false, error: chk.error }, { status: 400 });
    // New signup, or someone who unsubscribed earlier and is explicitly signing up again (re-activates them).
    const rows = await q(
      `INSERT INTO signups (email, source) VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE SET status = 'active', unsubscribed_at = NULL WHERE signups.status = 'unsubscribed'
       RETURNING id`,
      [chk.email, str(body.source, 100)]
    );
    if (rows.length) {
      const p = emailProvider();
      if (p.name !== "db-only") {
        const r = await p.addContact(chk.email);
        if (r.ok) await q("UPDATE signups SET synced_to_provider = true WHERE id = $1", [rows[0].id]);
        else await logError("subscribe:provider", r.error);
      }
    }
    return Response.json({ ok: true, message: "You're in. First email lands Monday." });
  } catch (e) {
    await logError("subscribe", e);
    return Response.json({ ok: false, error: "Something broke on our end. Try again in a minute." }, { status: 500 });
  }
}
