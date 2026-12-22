import { q, logError } from "@/lib/db";
import { trafficSource } from "@/lib/referrer";

const BOT = /bot|crawl|spider|slurp|headless|preview|facebookexternalhit|curl|wget|python|lighthouse|vercel/i;

// Separate aggregate table, so the existing pageviews table and its (day, path) key are untouched.
// Created lazily (CREATE TABLE IF NOT EXISTS) the first time a source is recorded on an instance,
// so no migration has to run before this code is deployed.
let sourcesTableReady: Promise<void> | null = null;
function ensureSourcesTable(): Promise<void> {
  if (!sourcesTableReady) {
    sourcesTableReady = q(
      `CREATE TABLE IF NOT EXISTS pageview_sources (
         day DATE NOT NULL,
         source TEXT NOT NULL,
         views INTEGER NOT NULL DEFAULT 0,
         PRIMARY KEY (day, source)
       )`
    ).then(() => undefined).catch((e) => {
      sourcesTableReady = null;
      throw e;
    });
  }
  return sourcesTableReady;
}

async function recordSource(src: string) {
  const upsert = () =>
    q(
      `INSERT INTO pageview_sources (day, source, views) VALUES ((now() AT TIME ZONE 'America/Toronto')::date, $1, 1)
       ON CONFLICT (day, source) DO UPDATE SET views = pageview_sources.views + 1`,
      [src]
    );
  try {
    await upsert();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (!/pageview_sources|does not exist|undefined_table|42P01/i.test(msg)) throw e;
    await ensureSourcesTable();
    await upsert();
  }
}

export async function POST(req: Request) {
  try {
    const ua = req.headers.get("user-agent") || "";
    if (BOT.test(ua)) return new Response(null, { status: 204 });
    const body = (await req.json().catch(() => ({}))) as { path?: unknown; ref?: unknown; utm?: unknown };
    const path = body.path;
    if (!path || typeof path !== "string" || !path.startsWith("/") || path.length > 200 || path.startsWith("/api")) return new Response(null, { status: 204 });
    const clean = path.split("?")[0];
    await q(
      `INSERT INTO pageviews (day, path, views) VALUES ((now() AT TIME ZONE 'America/Toronto')::date, $1, 1)
       ON CONFLICT (day, path) DO UPDATE SET views = pageviews.views + 1`,
      [clean]
    );
    // Source tracking is best-effort: a failure here never affects the page-view count or the response.
    try {
      const { source } = trafficSource({ ref: body.ref, utm: body.utm, headerReferer: req.headers.get("referer") });
      await recordSource(source);
    } catch (e) {
      await logError("pv-source", e);
    }
    return new Response(null, { status: 204 });
  } catch (e) {
    await logError("pv", e);
    return new Response(null, { status: 204 });
  }
}
