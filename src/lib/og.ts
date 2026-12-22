import type { Metadata } from "next";
import { SITE_NAME } from "./site";

/** Per-page Open Graph + Twitter card. Next replaces (not merges) parent openGraph, so repeat the shared fields. */
export function pageOg(title: string, description: string, path: string): Pick<Metadata, "openGraph" | "twitter"> {
  const full = title + " | " + SITE_NAME;
  // Setting openGraph on a page replaces the layout's, which drops the root opengraph-image file, so name it explicitly.
  const image = { url: "/opengraph-image", width: 1200, height: 630, alt: SITE_NAME + ": track down the cheapest bitcoin in Canada" };
  return {
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_CA", title: full, description, url: path, images: [image] },
    twitter: { card: "summary_large_image", title: full, description, images: [image.url] },
  };
}
