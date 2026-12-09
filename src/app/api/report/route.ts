import { q, logError } from "@/lib/db";
import { checkEmail, isUrl, readBody, str } from "@/lib/validate";

export async function POST(req: Request) {
  try {
    const body = await readBody(req);
    if (str(body.website)) return Response.json({ ok: true });
    const what = str(body.what_changed, 2000);
    if (!what || what.length < 10) return Response.json({ ok: false, error: "Tell us what changed (at least a sentence)." }, { status: 400 });
    const source = str(body.source_url, 500);
    if (source && !isUrl(source)) return Response.json({ ok: false, error: "The source link should start with https://" }, { status: 400 });
    let email: string | null = null;
    if (str(body.email)) {
      const chk = checkEmail(body.email);
      if (!chk.ok) return Response.json({ ok: false, error: chk.error }, { status: 400 });
      email = chk.email;
    }
    const slug = str(body.entry_slug, 80);
    await q("INSERT INTO fee_reports (entry_slug, platform_name, what_changed, source_url, email) VALUES ($1,$2,$3,$4,$5)", [slug, str(body.platform_name, 120), what, source, email]);
    return Response.json({ ok: true, message: "Thanks! We'll check it against the provider's page before updating." });
  } catch (e) {
    await logError("report", e);
    return Response.json({ ok: false, error: "Something broke on our end. Try again in a minute." }, { status: 500 });
  }
}
