export const SITE_NAME = "Satsquatch";
export const SITE_TAGLINE = "Track down the cheapest bitcoin in Canada.";
export const SITE_MARK = "🦶";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
export const TAGLINE = "Track down the cheapest bitcoin in Canada. See how many sats C$100 really gets you, live, fees and spreads included.";
export const SPONSOR_PRICE_CAD = 49;
