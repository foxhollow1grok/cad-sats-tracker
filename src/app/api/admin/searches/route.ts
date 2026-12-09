import { q } from "@/lib/db";
import { isAdmin, unauthorized } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const top = await q("SELECT lower(query) AS query, COUNT(*)::int AS n, MAX(created_at) AS last_seen FROM zero_result_searches GROUP BY lower(query) ORDER BY n DESC, last_seen DESC LIMIT 100");
  return Response.json({ zero_result_searches: top });
}
