// JSON-LD (structured data) builders. Pure functions so they're easy to unit test.
import { SITE_NAME, SITE_URL } from "./site";

export type JsonLdObject = Record<string, unknown>;

export interface Crumb { name: string; path: string }
export interface Faq { q: string; a: string }

export const abs = (path: string) => (path.startsWith("http") ? path : SITE_URL + (path === "/" ? "" : path));

const ORG_ID = SITE_URL + "/#organization";
const SITE_ID = SITE_URL + "/#website";

export function organizationLd(): JsonLdObject {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE_NAME,
    url: SITE_URL,
    logo: abs("/brand/satsquatch-lockup.svg"),
    description: "Satsquatch tracks what it really costs to buy bitcoin in Canada, live, with fees and spreads included.",
    alternateName: "Satsquatch Canada",
    knowsAbout: ["bitcoin", "buying bitcoin in Canada", "Canadian bitcoin exchange fees", "bitcoin spreads", "Canadian spot bitcoin ETFs", "sats"],
    areaServed: { "@type": "Country", name: "Canada" },
    // No public email or phone is published; the contact page lists the ways to reach Satsquatch.
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      url: SITE_URL + "/contact",
      areaServed: "CA",
      availableLanguage: ["English"],
    },
    address: { "@type": "PostalAddress", addressRegion: "ON", addressCountry: "CA" },
  };
}

export function webSiteLd(): JsonLdObject {
  return {
    "@type": "WebSite",
    "@id": SITE_ID,
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: "en-CA",
    publisher: { "@id": ORG_ID },
  };
}

export const DATASET_CITATION =
  "Satsquatch, " + SITE_URL + ". Free to quote or chart with a link to " + SITE_URL + " as the source.";

/** Dataset describing the live sats-per-C$100 comparison. */
export function datasetLd(opts: { path: string; name: string; description: string; modified?: string; platforms?: string[] }): JsonLdObject {
  const d: JsonLdObject = {
    "@type": "Dataset",
    "@id": abs(opts.path) + "#dataset",
    name: opts.name,
    description: opts.description,
    url: abs(opts.path),
    creator: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    inLanguage: "en-CA",
    isAccessibleForFree: true,
    creditText: "Satsquatch (" + SITE_URL + ")",
    citation: DATASET_CITATION,
    spatialCoverage: { "@type": "Place", name: "Canada" },
    keywords: ["bitcoin", "Canada", "CAD", "exchange fees", "spread", "sats"],
    variableMeasured: [
      { "@type": "PropertyValue", name: "Sats received", unitText: "sats" },
      { "@type": "PropertyValue", name: "All-in cost vs market price", unitText: "percent" },
    ],
  };
  if (opts.modified) d.dateModified = opts.modified;
  if (opts.platforms?.length) d.measurementTechnique = "Live public order-book and quote feeds plus each platform's published fees and spreads";
  return d;
}

export function breadcrumbLd(crumbs: Crumb[]): JsonLdObject {
  return {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: abs(c.path) })),
  };
}

export function faqLd(faqs: Faq[]): JsonLdObject {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** Wrap one or more nodes in a single @graph document. */
export function graphLd(nodes: JsonLdObject[]): JsonLdObject {
  return { "@context": "https://schema.org", "@graph": nodes };
}

/** Safe to inline: escapes "<" so "</script>" can never appear inside the JSON. */
export function serializeLd(data: JsonLdObject): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
