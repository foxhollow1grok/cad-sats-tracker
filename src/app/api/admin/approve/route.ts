import { q } from "@/lib/db";
import { isAdmin, unauthorized } from "@/lib/admin";

export const dynamic = "force-dynamic";

// Body: { id: number, action: "approve" | "reject", note?: string,
//         update?: { slug: string, fields: { fee_pct?, spread_pct?, fee_summary?, promo?, promo_source_url?, referral_url?, ... } } }
// Approving with `update` writes the fields to the entry and bumps last_verified to today.
const EDITABLE = new Set(["fee_pct","spread_pct","spread_low_pct","recurring_spread_pct","small_order_surcharge","mgmt_fee_pct","mer_pct","commission_cad","fee_summary","funding","limits","btc_withdrawal","summary","promo","promo_source_url","referral_url","website_url","published"]);

export async function POST(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { id?: number; action?: string; note?: string; update?: { slug?: string; fields?: Record<string, unknown> } };
  if (!body.id || (body.action !== "approve" && body.action !== "reject")) return Response.json({ error: "need id and action (approve|reject)" }, { status: 400 });
  const status = body.action === "approve" ? "approved" : "rejected";
  const rows = await q("UPDATE fee_reports SET status=$1, admin_note=$2, reviewed_at=now() WHERE id=$3 RETURNING *", [status, body.note ?? null, body.id]);
  if (!rows[0]) return Response.json({ error: "not found" }, { status: 404 });
  let updated = null;
  if (status === "approved" && body.update?.slug && body.update.fields) {
    const entries = Object.entries(body.update.fields).filter(([k]) => EDITABLE.has(k));
    if (entries.length) {
      const sets = entries.map(([k], i) => `${k} = $${i + 2}`).join(", ");
      const res = await q(`UPDATE entries SET ${sets}, last_verified = (now() AT TIME ZONE 'America/Toronto')::date, updated_at = now() WHERE slug = $1 RETURNING slug, last_verified`, [body.update.slug, ...entries.map(([, v]) => v)]);
      updated = res[0] ?? null;
    }
  }
  return Response.json({ ok: true, report: rows[0], updated });
}
