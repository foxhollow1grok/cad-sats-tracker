import { q, logError } from "@/lib/db";

const BOT = /bot|crawl|spider|slurp|headless|preview|facebookexternalhit|curl|wget|python|lighthouse|vercel/i;

export async function POST(req: Request) {
  try {
    const ua = req.headers.get("user-agent") || "";
    if (BOT.test(ua)) return new Response(null, { status: 204 });
    const { path } = (await req.json().catch(() => ({}))) as { path?: string };
    if (!path || typeof path !== "string" || !path.startsWith("/") || path.length > 200 || path.startsWith("/api")) return new Response(null, { status: 204 });
    const clean = path.split("?")[0];
    await q(
      `INSERT INTO pageviews (day, path, views) VALUES ((now() AT TIME ZONE 'America/Toronto')::date, $1, 1)
       ON CONFLICT (day, path) DO UPDATE SET views = pageviews.views + 1`,
      [clean]
    );
    return new Response(null, { status: 204 });
  } catch (e) {
    await logError("pv", e);
    return new Response(null, { status: 204 });
  }
}
