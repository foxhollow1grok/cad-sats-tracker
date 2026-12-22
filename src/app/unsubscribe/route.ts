import { verifyUnsubscribeToken, unsubscribeSignup } from "@/lib/unsubscribe";
import { SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

// GET  /unsubscribe?t=<signed token>  → unsubscribes and shows a confirmation page (link in the email footer)
// POST /unsubscribe?t=<signed token>  → RFC 8058 one-click unsubscribe (List-Unsubscribe-Post), returns 200 with no page
// The token is an HMAC-signed signup id, so nobody can unsubscribe someone else by guessing ids.

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function page(title: string, body: string, status = 200) {
  const html = `<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="color-scheme" content="dark"><title>${esc(title)} | ${SITE_NAME}</title>
<style>:root{color-scheme:dark}body{margin:0;background:#0D0F0F;color:#F6F3EE;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif}main{max-width:520px;margin:48px auto;padding:24px;background:#151817;border:1px solid #2C3630;border-top:3px solid #F37420;border-radius:14px}h1{font-size:22px;margin:0 0 10px;color:#F6F3EE}p{line-height:1.55;color:#D6D3CC}a{color:#F37420}a.btn{display:inline-block;background:#F37420;color:#111314;text-decoration:none;font-weight:700;padding:8px 14px;border-radius:8px;margin-top:4px}.brand{font-weight:800;margin-bottom:14px;color:#C59F6B;letter-spacing:.02em}.brand span{display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:50%;background:#F37420;margin-right:6px;font-size:13px}</style></head>
<body><main><div class="brand"><span>🦶</span>${SITE_NAME}</div><h1>${esc(title)}</h1>${body}<p><a class="btn" href="/">Back to ${SITE_NAME}</a></p></main></body></html>`;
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
    return page("This unsubscribe link isn't valid", "<p>The link may be incomplete. Open the \"Unsubscribe in one click\" button at the bottom of the latest Satsquatch email instead, and it will work.</p>", 400);
  }
  try {
    const r = await unsubscribeSignup(id);
    if (isPost) return new Response(null, { status: 200 });
    if (!r.found) return page("You're unsubscribed", "<p>This address isn't on the list anymore, so you won't get any more emails.</p>");
    const who = r.email ? ` (${esc(maskEmail(r.email))})` : "";
    return page("You're unsubscribed", `<p>Done${who}. You won't get The ${SITE_NAME} Monday report anymore. Changed your mind? Just sign up again on the site.</p>`);
  } catch {
    if (isPost) return new Response("error", { status: 500 });
    return page("Something went wrong", "<p>We couldn't process that just now. Please wait a minute and open the \"Unsubscribe in one click\" button in the email again.</p>", 500);
  }
}

export async function GET(req: Request) { return handle(req, false); }
export async function POST(req: Request) { return handle(req, true); }
