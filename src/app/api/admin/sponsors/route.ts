import { q } from "@/lib/db";
import { isAdmin, unauthorized } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const [inquiries, weeks] = await Promise.all([
    q("SELECT * FROM sponsor_inquiries ORDER BY created_at DESC LIMIT 200"),
    q("SELECT * FROM sponsor_weeks ORDER BY week_start ASC"),
  ]);
  return Response.json({ inquiries, weeks });
}

// Body: { week_start: "YYYY-MM-DD", status: "available"|"held"|"booked", sponsor_name?, price_cad?, message?, link_url? }
export async function POST(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const b = (await req.json().catch(() => ({}))) as Record<string, string | number | undefined>;
  if (!b.week_start || !/^\d{4}-\d{2}-\d{2}$/.test(String(b.week_start))) return Response.json({ error: "week_start YYYY-MM-DD required" }, { status: 400 });
  const status = ["available", "held", "booked"].includes(String(b.status)) ? String(b.status) : "available";
  const rows = await q(
    `INSERT INTO sponsor_weeks (week_start, status, sponsor_name, price_cad, message, link_url) VALUES ($1,$2,$3,COALESCE($4,49),$5,$6)
     ON CONFLICT (week_start) DO UPDATE SET status=EXCLUDED.status, sponsor_name=EXCLUDED.sponsor_name, price_cad=EXCLUDED.price_cad, message=EXCLUDED.message, link_url=EXCLUDED.link_url RETURNING *`,
    [b.week_start, status, b.sponsor_name ?? null, b.price_cad ?? null, b.message ?? null, b.link_url ?? null]
  );
  return Response.json({ ok: true, week: rows[0] });
}
