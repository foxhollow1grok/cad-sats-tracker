import { q, logError } from "@/lib/db";
import { clickAttribution, parseClickReferer } from "@/lib/attribution";
import { writeWithAttribution } from "@/lib/attribution-schema";
import { classifyClick } from "@/lib/click-filter";

export const dynamic = "force-dynamic";

const REDIRECT_HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

async function handle(req: Request, ctx: { params: Promise<{ slug: string }> }, method: "GET" | "HEAD") {
  const { slug } = await ctx.params;
  try {
    const rows = await q("SELECT website_url, referral_url FROM entries WHERE slug = $1", [slug]);
    if (!rows[0]) return Response.redirect(new URL("/platforms", req.url), 302);
    // External destination is passed through untouched: internal utm_* params are never forwarded.
    const target: string = rows[0].referral_url || rows[0].website_url;

    // Always redirect. Only the click log skips suspected bots, prefetches and direct automated hits.
    const verdict = classifyClick({ method, headers: req.headers, requestHost: req.headers.get("host") });
    if (verdict.log) {
      try {
        const ref = parseClickReferer(req.headers.get("referer"), req.headers.get("host"));
        const attr = clickAttribution(new URL(req.url), ref);
        const vals = [slug, target, ref.stored, attr.utm_source ?? null, attr.utm_medium ?? null, attr.utm_campaign ?? null];
        await writeWithAttribution(
          () =>
            q(
              "INSERT INTO sponsor_clicks (slug, target_url, referer, utm_source, utm_medium, utm_campaign) VALUES ($1,$2,$3,$4,$5,$6)",
              vals
            ),
          () => q("INSERT INTO sponsor_clicks (slug, target_url, referer) VALUES ($1,$2,$3)", [slug, target, ref.stored])
        );
      } catch (e) {
        await logError("go:log", e);
      }
    }
    return new Response(null, { status: 302, headers: { Location: target, ...REDIRECT_HEADERS } });
  } catch (e) {
    await logError("go", e);
    return Response.redirect(new URL("/platforms", req.url), 302);
  }
}

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return handle(req, ctx, "GET");
}

// Link checkers often send HEAD. Redirect, never log.
export async function HEAD(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return handle(req, ctx, "HEAD");
}
