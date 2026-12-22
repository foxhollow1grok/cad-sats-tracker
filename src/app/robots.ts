import type { MetadataRoute } from "next";

// Canonical production origin, so robots.txt always points crawlers at satsquatch.ca.
const CANONICAL = "https://satsquatch.ca";

// Public pages are open to search engines and AI search / answer-engine crawlers alike.
// /api/ (internal endpoints) and /go/ (outbound click redirects) stay off-limits.
const DISALLOW = ["/api/", "/go/"];
const AI_AND_SEARCH_BOTS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot", // ChatGPT Search
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "Applebot",
  "DuckAssistBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: DISALLOW },
      { userAgent: AI_AND_SEARCH_BOTS, allow: "/", disallow: DISALLOW },
    ],
    sitemap: `${CANONICAL}/sitemap.xml`,
  };
}
