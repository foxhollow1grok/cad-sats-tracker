import { q, logError } from "@/lib/db";
import { checkEmail, readBody, str } from "@/lib/validate";

export async function POST(req: Request) {
  try {
    const body = await readBody(req);
    if (str(body.website)) return Response.json({ ok: true });
    const name = str(body.name, 120);
    if (!name) return Response.json({ ok: false, error: "Add your name." }, { status: 400 });
    const chk = checkEmail(body.email);
    if (!chk.ok) return Response.json({ ok: false, error: chk.error }, { status: 400 });
    await q("INSERT INTO sponsor_inquiries (name, email, company, message) VALUES ($1,$2,$3,$4)", [name, chk.email, str(body.company, 160), str(body.message, 3000)]);
    return Response.json({ ok: true, message: "Got it. We'll reply within a couple of days." });
  } catch (e) {
    await logError("sponsor-inquiry", e);
    return Response.json({ ok: false, error: "Something broke on our end. Try again in a minute." }, { status: 500 });
  }
}
