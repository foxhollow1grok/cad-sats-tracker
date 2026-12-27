import type { Metadata, Viewport } from "next";
import Link from "next/link";
import localFont from "next/font/local";
import "./globals.css";
import Beacon from "@/components/Beacon";
import AttributionTracker from "@/components/AttributionTracker";
import { SITE_NAME, SITE_URL, TAGLINE } from "@/lib/site";

const archivo = localFont({ src: "../fonts/ArchivoBlack-Regular.ttf", weight: "400", variable: "--font-display", display: "swap" });
const barlow = localFont({ src: "../fonts/BarlowCondensed-Bold.ttf", weight: "700", variable: "--font-cond", display: "swap" });
const inter = localFont({ src: "../fonts/Inter-Variable.ttf", weight: "100 900", variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: track down the cheapest bitcoin in Canada`, template: `%s | ${SITE_NAME}` },
  description: TAGLINE + " Compare Wealthsimple, Shakepay, NDAX, Newton, Kraken, Bitbuy and Canadian bitcoin ETFs.",
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_CA", title: `${SITE_NAME}: track down the cheapest bitcoin in Canada`, description: TAGLINE },
  twitter: { card: "summary_large_image", title: `${SITE_NAME}: track down the cheapest bitcoin in Canada`, description: TAGLINE },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0D0F0F" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-CA" className={`${archivo.variable} ${barlow.variable} ${inter.variable}`}>
      <body>
        <header className="header">
          <div className="wrap">
            <Link href="/" className="brand" aria-label={SITE_NAME + " home"}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="brand-logo" src="/brand/satsquatch-lockup-dark.svg" alt={SITE_NAME} width={541} height={128} />
            </Link>
            <nav className="nav" aria-label="Main">
              <Link href="/calculator">Calculator</Link>
              <Link href="/platforms">Platforms</Link>
              <Link href="/platforms?type=etf">ETFs</Link>
            </nav>
          </div>
        </header>
        <main><div className="wrap">{children}</div></main>
        <footer className="footer">
          <div className="wrap">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <Link href="/" className="footer-logo" aria-label={SITE_NAME + " home"}><img src="/brand/satsquatch-lockup-dark.svg" alt={SITE_NAME} width={541} height={128} /></Link>
            <div className="links">
              <Link href="/methodology">How we calculate</Link>
              <Link href="/report">Report a fee change</Link>
              <Link href="/sponsor">Sponsor</Link>
              <Link href="/platforms">All platforms</Link>
              <Link href="/about">About</Link>
              <Link href="/contact">Contact</Link>
              <Link href="/privacy">Privacy</Link>
            </div>
            <p><strong>Not financial advice.</strong> This site compares published fees and live prices to help you shop around. Prices move every second and platforms change fees. Always check the final quote before you buy. Some outbound links may become referral links; that never changes the ranking.</p>
            <p>© {new Date().getFullYear()} {SITE_NAME}. Made in Canada. Satsquatch hunts down the cheapest sats so you don&apos;t have to.</p>
          </div>
        </footer>
        <Beacon />
        <AttributionTracker />
      </body>
    </html>
  );
}
