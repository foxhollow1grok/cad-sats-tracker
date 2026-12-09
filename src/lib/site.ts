export const SITE_NAME = "CAD Sats Tracker";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
export const TAGLINE = "How many sats does C$100 actually get you? Live, fees and spreads included.";
export const SPONSOR_PRICE_CAD = 49;
