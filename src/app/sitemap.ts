import type { MetadataRoute } from "next";
import { getEntries } from "@/lib/entries";
import { SITE_URL } from "@/lib/site";
import { COMPARISONS, CHEAPEST_PATH, comparePath } from "@/lib/comparisons";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries = await getEntries().catch(() => []);
  const now = new Date();
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "hourly", priority: 1 },
    { url: `${SITE_URL}/calculator`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}${CHEAPEST_PATH}`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/platforms`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/methodology`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE_URL}/sponsor`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE_URL}/report`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE_URL}/contact`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "monthly", priority: 0.2 },
    ...COMPARISONS.map((c) => ({ url: `${SITE_URL}${comparePath(c.slug)}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.8 })),
    ...entries.map((e) => ({ url: `${SITE_URL}/platforms/${e.slug}`, lastModified: new Date(e.last_verified), changeFrequency: "weekly" as const, priority: 0.7 })),
  ];
}
