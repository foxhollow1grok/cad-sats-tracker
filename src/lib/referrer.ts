// Privacy-friendly traffic-source parsing for /api/pv.
// Stores only a bare hostname (no path, no query, no cookies, no IP) or a sanitized utm_source.
// Pure functions so they are easy to unit test.

export const MAX_SOURCE_LEN = 100;
const MAX_INPUT_LEN = 2048;

/** Hosts that are "us": a referral from these is internal navigation, not a traffic source. */
const SELF_HOSTS = ["satsquatch.ca", "cad-sats-tracker.vercel.app"];

export function isSelfHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === "localhost" || h === "127.0.0.1" || h === "[::1]") return true;
  return SELF_HOSTS.some((s) => h === s || h.endsWith("." + s));
}

/**
 * Extract a normalized hostname from a referrer URL (or bare host).
 * Returns null for empty/invalid values. Strips a leading "www." and any port.
 */
export function referrerHost(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let s = raw.trim();
  if (!s || s.length > MAX_INPUT_LEN) return null;
  if (!/^https?:\/\//i.test(s)) {
    // Bare host like "google.com" or "google.com/search"; reject other schemes (javascript:, mailto:, ...).
    if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[^:/]+:\d+(\/|$)/.test(s)) return null;
    s = "https://" + s;
  }
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  let host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (host.startsWith("www.")) host = host.slice(4);
  if (!host) return null;
  // Hostnames only: letters, digits, dots, hyphens, or IPv6 in brackets.
  if (!/^(\[[0-9a-f:.]+\]|[a-z0-9-]+(\.[a-z0-9-]+)*)$/.test(host)) return null;
  if (host.length > MAX_SOURCE_LEN) host = host.slice(0, MAX_SOURCE_LEN);
  return host;
}

/** Sanitize a utm_source value: lowercase, safe characters only, truncated. Returns null if unusable. */
export function cleanUtmSource(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().toLowerCase().replace(/[^a-z0-9._+-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!s) return null;
  return s.slice(0, 60);
}

export type SourceKind = "utm" | "referral" | "internal" | "direct";

export interface TrafficSource {
  /** Value stored in pageview_sources.source, e.g. "utm:reddit", "google.com", "direct". */
  source: string;
  kind: SourceKind;
}

/**
 * Decide the traffic source for a page view.
 * Priority: utm_source > external referrer host > internal (self-referral) > direct.
 *
 * `ref` is document.referrer sent by the beacon (may be ""). The Referer header of the beacon
 * request is the page itself, so it is only used as a fallback when the client sent no `ref`
 * field at all and the header happens to be external.
 */
export function trafficSource(input: { ref?: unknown; utm?: unknown; headerReferer?: string | null }): TrafficSource {
  const utm = cleanUtmSource(input.utm);
  if (utm) return { source: ("utm:" + utm).slice(0, MAX_SOURCE_LEN), kind: "utm" };

  let host: string | null = null;
  if (typeof input.ref === "string") {
    host = referrerHost(input.ref);
  } else {
    const h = referrerHost(input.headerReferer ?? null);
    host = h && !isSelfHost(h) ? h : null;
  }
  if (!host) return { source: "direct", kind: "direct" };
  if (isSelfHost(host)) return { source: "internal", kind: "internal" };
  return { source: host, kind: "referral" };
}
