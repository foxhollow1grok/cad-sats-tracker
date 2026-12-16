import { verifyUnsubscribeToken, unsubscribeSignup } from "@/lib/unsubscribe";
import { SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

// GET  /unsubscribe?t=<signed token>  → unsubscribes and shows a confirmation page (link in the email footer)
// POST /unsubscribe?t=<signed token>  → RFC 8058 one-click unsubscribe (List-Unsubscribe-Post), returns 200 with no page
// The token is an HMAC-signed signup id, so nobody can unsubscribe someone else by guessing ids.

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function page(title: string, body: string, status = 200) {
  const html = `<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} | ${SITE_NAME}</title>
<style>body{margin:0;background:#fbfaf7;color:#16181d;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif}main{max-width:520px;margin:48px auto;padding:24px;background:#fff;border:1px solid #e6e3dc;border-radius:12px}h1{font-size:22px;margin:0 0 10px}p{line-height:1.5}a{color:#9a5200}.brand{font-weight:800;margin-bottom:14px}</style></head>
<body><main><div class="brand">🦶 ${SITE_NAME}</div><h1>${esc(title)}</h1>${body}<p><a href="/">Back to ${SITE_NAME}</a></p></main></body></html>`;
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
}

function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  return `${local.slice(0, 1)}***@${domain ?? ""}`;
}

async function handle(req: Request, isPost: boolean) {
  const token = new URL(req.url).searchParams.get("t");
  const id = verifyUnsubscribeToken(token);
  if (id === null) {
    if (isPost) return new Response("invalid token", { status: 400 });
    return page("This unsubscribe link isn't valid", "<p>The link may be incomplete. You can also reply to any issue with \"unsubscribe\" and we'll remove you.</p>", 400);
  }
  try {
    const r = await unsubscribeSignup(id);
    if (isPost) return new Response(null, { status: 200 });
    if (!r.found) return page("You're unsubscribed", "<p>This address isn't on the list anymore, so you won't get any more emails.</p>");
    const who = r.email ? ` (${esc(maskEmail(r.email))})` : "";
    return page("You're unsubscribed", `<p>Done${who}. You won't get The ${SITE_NAME} Monday report anymore. Changed your mind? Just sign up again on the site.</p>`);
  } catch {
    if (isPost) return new Response("error", { status: 500 });
    return page("Something went wrong", "<p>We couldn't process that just now. Please try again, or reply \"unsubscribe\" to any issue.</p>", 500);
  }
}

export async function GET(req: Request) { return handle(req, false); }
export async function POST(req: Request) { return handle(req, true); }
