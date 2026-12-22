import { NextResponse, type NextRequest } from "next/server";
import { MARKDOWN_HEADERS, homeMarkdown, notFoundMarkdown, wantsMarkdown } from "@/lib/agent-markdown";

const INTERNAL_HEADER = "x-satsquatch-internal-render";

// Agent-friendly content negotiation:
// - GET / with Accept: text/markdown -> Markdown summary of the homepage (Vary: Accept).
// - Unknown paths with Accept: text/markdown -> HTTP 404 with a Markdown body.
// - The homepage HTML response carries Vary: Accept too, so caches keep the HTML and Markdown variants apart.

export const config = {
  // Skip Next internals and static files (anything with a dot, e.g. .png, .svg, .txt, .xml, .ico).
  matcher: ["/((?!_next/|.*\\..*).*)"],
};

const STATIC_PATHS = new Set([
  "/",
  "/calculator",
  "/cheapest-way-to-buy-bitcoin-canada",
  "/platforms",
  "/methodology",
  "/sponsor",
  "/report",
  "/about",
  "/contact",
  "/privacy",
  "/unsubscribe",
]);

function isKnownPath(pathname: string): boolean {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (STATIC_PATHS.has(p)) return true;
  if (p.startsWith("/api/") || p.startsWith("/go/")) return true;
  if (/^\/platforms\/[^/]+$/.test(p) || /^\/compare\/[^/]+$/.test(p)) return true; // dynamic pages decide their own 404s
  return false;
}

function hasAcceptToken(vary: string | null): boolean {
  return !!vary && vary.split(",").some((t) => t.trim().toLowerCase() === "accept");
}

function withAccept(vary: string | null): string {
  if (!vary) return "Accept";
  return hasAcceptToken(vary) ? vary : `${vary}, Accept`;
}

/** Render the page normally, then make sure the HTML response advertises Vary: Accept. */
async function renderWithVaryAccept(req: NextRequest) {
  const h = new Headers(req.headers);
  h.set(INTERNAL_HEADER, "1");
  h.delete("accept-encoding"); // keep the body unencoded so it can be passed through untouched
  // req.url keeps the original query string (e.g. ?_rsc=...), which nextUrl can drop.
  const upstream = await fetch(new URL(req.url), { headers: h, redirect: "manual" });
  const headers = new Headers(upstream.headers);
  headers.set("vary", withAccept(headers.get("vary")));
  headers.delete("content-encoding");
  headers.delete("content-length");
  headers.delete("transfer-encoding");
  const body = req.method === "HEAD" || upstream.status === 304 ? null : upstream.body;
  return new NextResponse(body, { status: upstream.status, statusText: upstream.statusText, headers });
}

export async function proxy(req: NextRequest) {
  // Second hop of our own internal render: pass straight through (no loops).
  if (req.headers.get(INTERNAL_HEADER) === "1") return NextResponse.next();
  const md = (req.method === "GET" || req.method === "HEAD") && wantsMarkdown(req.headers.get("accept"));
  const { pathname } = req.nextUrl;

  if (md && (pathname === "/" )) {
    return new NextResponse(req.method === "HEAD" ? null : homeMarkdown(), { status: 200, headers: { ...MARKDOWN_HEADERS, "cache-control": "public, max-age=0, must-revalidate" } });
  }
  if (md && !isKnownPath(pathname)) {
    return new NextResponse(req.method === "HEAD" ? null : notFoundMarkdown(pathname), { status: 404, headers: { ...MARKDOWN_HEADERS, "cache-control": "no-store" } });
  }
  // Only the homepage is content-negotiated, so only its HTML response needs Vary: Accept. Next.js always writes its
  // own Vary (rsc, next-router-*) after the proxy runs, so the proxy re-renders "/" once internally and appends Accept.
  const isHomeGet = pathname === "/" && (req.method === "GET" || req.method === "HEAD");
  if (!isHomeGet) return NextResponse.next();
  // Next.js client-side navigations fetch the RSC payload (Sec-Fetch-Dest: empty); Next hides the RSC headers from the
  // proxy, so re-rendering those internally would return HTML and force a full reload. Only re-render document requests
  // (and clients that send no Sec-Fetch-* headers, like curl and most agents).
  const dest = req.headers.get("sec-fetch-dest");
  if (dest && dest !== "document") return NextResponse.next();
  try {
    return await renderWithVaryAccept(req);
  } catch {
    return NextResponse.next();
  }
}
