// Cookie-free campaign attribution (utm_source / utm_medium / utm_campaign).
// The browser keeps the latest tagged landing in sessionStorage (per tab, cleared when the tab closes,
// never sent anywhere by itself). It is only sent to our own server when the visitor subscribes
// (JSON body of /api/subscribe) or clicks an outbound /go/ link (query params on that internal link).
// No cookies, no localStorage, no third-party scripts. Pure functions so they are easy to unit test.

export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign"] as const;
export type UtmKey = (typeof UTM_KEYS)[number];
export type Attribution = Partial<Record<UtmKey, string>>;

export const MAX_UTM_LEN = 64;
export const ATTRIBUTION_STORAGE_KEY = "sq_attr";
const MAX_RAW_LEN = 512;

/**
 * Sanitize one UTM value: trim, lowercase, keep only a-z 0-9 - _ . , collapse repeats,
 * trim separators, cap at 64 chars. Returns null when nothing usable is left.
 */
export function cleanUtm(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let raw = input;
  if (raw.length > MAX_RAW_LEN) raw = raw.slice(0, MAX_RAW_LEN);
  let s = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-._]+|[-._]+$/g, "");
  if (!s) return null;
  if (s.length > MAX_UTM_LEN) s = s.slice(0, MAX_UTM_LEN).replace(/[-._]+$/g, "");
  return s || null;
}

type ParamSource = URLSearchParams | Record<string, unknown> | null | undefined;

function readParam(src: ParamSource, key: UtmKey): unknown {
  if (!src) return undefined;
  if (src instanceof URLSearchParams) return src.get(key);
  return (src as Record<string, unknown>)[key];
}

/** Pull and sanitize the three UTM fields from URLSearchParams or a plain object (e.g. a JSON body). */
export function extractAttribution(src: ParamSource): Attribution {
  const out: Attribution = {};
  for (const k of UTM_KEYS) {
    const v = cleanUtm(readParam(src, k));
    if (v) out[k] = v;
  }
  return out;
}

export function hasAttribution(a: Attribution | null | undefined): boolean {
  return !!a && UTM_KEYS.some((k) => !!a[k]);
}

/** Parse a stored sessionStorage value. Tolerates garbage. */
export function parseStoredAttribution(raw: string | null | undefined): Attribution {
  if (!raw) return {};
  try {
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {};
    return extractAttribution(obj as Record<string, unknown>);
  } catch {
    return {};
  }
}

/**
 * Latest-touch within the tab session: if the current URL carries any UTM tag, it replaces the stored
 * set (so a partial new tag never mixes with an older campaign). Otherwise the stored set is kept,
 * which carries attribution across internal navigation.
 */
export function nextAttribution(stored: Attribution, fromUrl: Attribution): Attribution {
  return hasAttribution(fromUrl) ? { ...fromUrl } : { ...stored };
}

/** Append attribution to an internal /go/ link, without overwriting tags already on the link. */
export function decorateGoHref(href: string, attr: Attribution, base = "https://satsquatch.ca"): string {
  if (!hasAttribution(attr)) return href;
  let u: URL;
  try {
    u = new URL(href, base);
  } catch {
    return href;
  }
  if (!/^\/go\/[^/]+\/?$/.test(u.pathname)) return href;
  const absolute = /^[a-z][a-z0-9+.-]*:/i.test(href);
  if (absolute && u.origin !== new URL(base).origin) return href;
  for (const k of UTM_KEYS) {
    const v = attr[k];
    if (v && !u.searchParams.has(k)) u.searchParams.set(k, v);
  }
  if (absolute) return u.toString();
  return u.pathname + u.search + u.hash;
}

/** Hosts that count as our own site when reading a Referer. */
export function isOwnHost(host: string, requestHost?: string | null): boolean {
  const h = host.toLowerCase();
  if (h === "localhost" || h === "127.0.0.1" || h === "[::1]") return true;
  if (requestHost && h === requestHost.toLowerCase().split(":")[0]) return true;
  return ["satsquatch.ca", "cad-sats-tracker.vercel.app"].some((s) => h === s || h.endsWith("." + s));
}

export interface RefererInfo {
  /** True when the Referer is a page on our own site. */
  sameOrigin: boolean;
  /** Same-origin: the path only (no query). External: "ext:<hostname>". Null when missing/invalid. */
  stored: string | null;
  /** UTM tags found on the same-origin referring page URL (fallback when the /go/ link was not decorated). */
  attribution: Attribution;
}

/** Parse the Referer header of a /go/ request. Never keeps query strings or full external URLs. */
export function parseClickReferer(referer: string | null | undefined, requestHost?: string | null): RefererInfo {
  const none: RefererInfo = { sameOrigin: false, stored: null, attribution: {} };
  if (!referer || referer.length > 2048) return none;
  let u: URL;
  try {
    u = new URL(referer);
  } catch {
    return none;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return none;
  if (isOwnHost(u.hostname, requestHost)) {
    return { sameOrigin: true, stored: u.pathname.slice(0, 300), attribution: extractAttribution(u.searchParams) };
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  return { sameOrigin: false, stored: ("ext:" + host).slice(0, 300), attribution: {} };
}

/** Attribution for a /go/ click: tags on the /go/ URL win; otherwise tags on the same-origin referring page. */
export function clickAttribution(goUrl: URL, ref: RefererInfo): Attribution {
  const fromGo = extractAttribution(goUrl.searchParams);
  return hasAttribution(fromGo) ? fromGo : ref.attribution;
}
