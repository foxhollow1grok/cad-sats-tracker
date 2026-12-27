// Decide whether a /go/[slug] hit should be counted in sponsor_clicks.
// The redirect itself is ALWAYS served; this only decides whether to log.
//
// Why clicks were inflated: the old check only skipped user agents containing bot/crawl/spider/etc.
// Production rows show sweeps that hit every one of the 31 platforms within 1-3 minutes with NO Referer
// (e.g. Dec 18, Dec 21, Dec 23), i.e. automated clients requesting /go/<slug> directly with a
// browser-like user agent. A real visitor reaches /go/<slug> by clicking a link on a satsquatch.ca page.
//
// Rules (skip logging if ANY "skip" rule matches; otherwise log only with a human signal):
//  Skip: 1. method is not GET (HEAD link checks)
//        2. prefetch / prerender: Sec-Purpose or Purpose contains prefetch/prerender, X-Moz: prefetch,
//           or a Next-Router-Prefetch header
//        3. missing user agent, or a known bot / crawler / HTTP library / headless / preview UA
//        4. Sec-Fetch-Dest present and not "document" (fetch/XHR/image, not a page navigation)
//        5. Sec-Fetch-Mode present and not "navigate"
//        6. no Accept-Language header (real browsers send it; most scripts and libraries do not)
//        7. Referer is present but from another site AND there is no user-activation signal
//  Log when a human signal is present:
//        A. Referer is a satsquatch.ca page (clicked from our site), or
//        B. Sec-Fetch-Site: same-origin (clicked from our site; covers privacy browsers that strip Referer), or
//        C. Sec-Fetch-User: ?1 (browser says a person activated the navigation; covers typing/pasting
//           /go/<slug>, bookmarks, and newsletter links opened from a mail client)
//  Otherwise skip: no Referer, not same-origin, no user activation = direct automated fetch.

export interface ClickRequestInfo {
  method: string;
  headers: { get(name: string): string | null };
  requestHost?: string | null;
}

export type ClickVerdict = { log: true; reason: "same-origin-referer" | "same-origin-fetch" | "user-activated" } | { log: false; reason: string };

const BOT_UA =
  /bot|crawl|spider|slurp|headless|preview|facebookexternalhit|curl|wget|python|requests|urllib|aiohttp|httpx|scrapy|go-http-client|axios|node|undici|okhttp|java\/|apache-http|libwww|guzzle|php|ruby|perl|playwright|puppeteer|selenium|phantom|lighthouse|pagespeed|chrome-lighthouse|ahrefs|semrush|mj12|bytespider|gptbot|chatgpt|claude|anthropic|perplexity|twitterbot|slackbot|discordbot|linkedinbot|telegrambot|whatsapp|embedly|vkshare|vercel|monitor|uptime|pingdom|statuscake|check|scan|fetch|http-client|httpclient|postman|insomnia|smoke/i;

function isOwnReferer(referer: string, requestHost?: string | null): boolean {
  try {
    const u = new URL(referer);
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h === "127.0.0.1" || h === "[::1]") return true;
    if (requestHost && h === requestHost.toLowerCase().split(":")[0]) return true;
    return ["satsquatch.ca", "cad-sats-tracker.vercel.app"].some((s) => h === s || h.endsWith("." + s));
  } catch {
    return false;
  }
}

export function classifyClick(req: ClickRequestInfo): ClickVerdict {
  const h = req.headers;
  if (req.method.toUpperCase() !== "GET") return { log: false, reason: "non-get" };

  const purpose = ((h.get("sec-purpose") || "") + " " + (h.get("purpose") || "") + " " + (h.get("x-moz") || "")).toLowerCase();
  if (/prefetch|prerender/.test(purpose) || h.get("next-router-prefetch")) return { log: false, reason: "prefetch" };

  const ua = (h.get("user-agent") || "").trim();
  if (!ua) return { log: false, reason: "no-user-agent" };
  if (BOT_UA.test(ua)) return { log: false, reason: "bot-user-agent" };

  const dest = (h.get("sec-fetch-dest") || "").toLowerCase();
  if (dest && dest !== "document") return { log: false, reason: "not-document" };
  const mode = (h.get("sec-fetch-mode") || "").toLowerCase();
  if (mode && mode !== "navigate") return { log: false, reason: "not-navigate" };

  if (!(h.get("accept-language") || "").trim()) return { log: false, reason: "no-accept-language" };

  const referer = (h.get("referer") || "").trim();
  const ownReferer = !!referer && isOwnReferer(referer, req.requestHost);
  const site = (h.get("sec-fetch-site") || "").toLowerCase();
  const userActivated = (h.get("sec-fetch-user") || "").trim() === "?1";

  if (ownReferer) return { log: true, reason: "same-origin-referer" };
  if (site === "same-origin") return { log: true, reason: "same-origin-fetch" };
  if (userActivated) return { log: true, reason: "user-activated" };
  if (referer) return { log: false, reason: "external-referer-no-activation" };
  return { log: false, reason: "no-human-signal" };
}
