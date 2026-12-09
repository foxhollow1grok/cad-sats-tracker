import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import SponsorBar from "@/components/SponsorBar";
import Beacon from "@/components/Beacon";
import { SITE_NAME, SITE_URL, TAGLINE } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: cheapest way to buy bitcoin in Canada, live`, template: `%s | ${SITE_NAME}` },
  description: TAGLINE + " Compare Wealthsimple, Shakepay, NDAX, Newton, Kraken, Bitbuy and Canadian bitcoin ETFs.",
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_CA" },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f7931a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-CA">
      <body>
        <SponsorBar />
        <header className="header">
          <div className="wrap">
            <Link href="/" className="brand"><span className="dot">₿</span>{SITE_NAME}</Link>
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
            <div className="links">
              <Link href="/methodology">How we calculate</Link>
              <Link href="/report">Report a fee change</Link>
              <Link href="/sponsor">Sponsor</Link>
              <Link href="/platforms">All platforms</Link>
            </div>
            <p><strong>Not financial advice.</strong> This site compares published fees and live prices to help you shop around. Prices move every second and platforms change fees. Always check the final quote before you buy. Some outbound links may become referral links; that never changes the ranking.</p>
            <p>© {new Date().getFullYear()} {SITE_NAME}. Made in Canada.</p>
          </div>
        </footer>
        <Beacon />
      </body>
    </html>
  );
}
