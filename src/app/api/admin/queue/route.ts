import { q } from "@/lib/db";
import { isAdmin, unauthorized } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const reports = await q("SELECT * FROM fee_reports WHERE status = 'pending' ORDER BY created_at ASC LIMIT 200");
  return Response.json({ pending: reports.length, reports });
}
