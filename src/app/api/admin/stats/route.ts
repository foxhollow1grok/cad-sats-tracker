import { q } from "@/lib/db";
import { isAdmin, unauthorized } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const [pv, pv30, top, signups, clicks, clicksBySlug, reports, inquiries, errors, sources] = await Promise.all([
    q("SELECT COALESCE(SUM(views),0)::int AS n FROM pageviews"),
    q("SELECT COALESCE(SUM(views),0)::int AS n FROM pageviews WHERE day >= (now() AT TIME ZONE 'America/Toronto')::date - 30"),
    q("SELECT path, SUM(views)::int AS views FROM pageviews GROUP BY path ORDER BY views DESC LIMIT 15"),
    q("SELECT COUNT(*)::int AS n FROM signups WHERE status='active'"),
    q("SELECT COUNT(*)::int AS n FROM sponsor_clicks"),
    q("SELECT slug, COUNT(*)::int AS clicks FROM sponsor_clicks GROUP BY slug ORDER BY clicks DESC"),
    q("SELECT status, COUNT(*)::int AS n FROM fee_reports GROUP BY status"),
    q("SELECT COUNT(*)::int AS n FROM sponsor_inquiries"),
    q("SELECT where_, message, created_at FROM errors ORDER BY created_at DESC LIMIT 20"),
    // Traffic sources (referrer host / utm_source). Empty until the table exists and views arrive.
    q(
      "SELECT source, SUM(views)::int AS views FROM pageview_sources WHERE day >= (now() AT TIME ZONE 'America/Toronto')::date - 30 GROUP BY source ORDER BY views DESC LIMIT 20"
    ).catch(() => [] as { source: string; views: number }[]),
  ]);
  return Response.json({
    pageviews_total: pv[0].n, pageviews_30d: pv30[0].n, top_pages: top,
    signups: signups[0].n, outbound_clicks: clicks[0].n, clicks_by_slug: clicksBySlug,
    fee_reports: reports, sponsor_inquiries: inquiries[0].n, recent_errors: errors,
    sources_30d: sources,
  });
}
