import { q, logError } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  try {
    const rows = await q("SELECT website_url, referral_url FROM entries WHERE slug = $1", [slug]);
    if (!rows[0]) return Response.redirect(new URL("/platforms", req.url), 302);
    const target: string = rows[0].referral_url || rows[0].website_url;
    const ua = req.headers.get("user-agent") || "";
    if (!/bot|crawl|spider|slurp|headless|facebookexternalhit/i.test(ua)) {
      await q("INSERT INTO sponsor_clicks (slug, target_url, referer) VALUES ($1,$2,$3)", [slug, target, (req.headers.get("referer") || "").slice(0, 300) || null]);
    }
    return new Response(null, { status: 302, headers: { Location: target, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  } catch (e) {
    await logError("go", e);
    return Response.redirect(new URL("/platforms", req.url), 302);
  }
}
