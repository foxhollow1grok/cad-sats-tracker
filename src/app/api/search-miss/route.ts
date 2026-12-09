import { q, logError } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { query, filters } = (await req.json().catch(() => ({}))) as { query?: string; filters?: string };
    if (!query || typeof query !== "string" || query.trim().length < 2) return new Response(null, { status: 204 });
    await q("INSERT INTO zero_result_searches (query, filters) VALUES ($1, $2)", [query.trim().slice(0, 200), typeof filters === "string" ? filters.slice(0, 200) : null]);
    return new Response(null, { status: 204 });
  } catch (e) {
    await logError("search-miss", e);
    return new Response(null, { status: 204 });
  }
}
