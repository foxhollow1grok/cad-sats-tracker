import type { Metadata } from "next";
import Link from "next/link";
import { pageOg } from "@/lib/og";

const TITLE = "Privacy policy";
const DESCRIPTION =
  "How Satsquatch handles your data: cookie-free aggregate page counts, newsletter emails used only for the Monday report, forms, and outbound links.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/privacy" },
  ...pageOg(TITLE, DESCRIPTION, "/privacy"),
};

export default function Page() {
  return (
    <div className="prose">
      <section className="hero">
        <h1>Privacy policy</h1>
        <p>Plain English, no legalese. Satsquatch collects as little as possible, never sells your data, and uses no ad trackers.</p>
      </section>
      <div className="card">
        <p className="small muted">Last updated: December 21, 2026</p>

        <h2>The short version</h2>
        <ul>
          <li>No advertising trackers, no analytics cookies, and no personal profiles.</li>
          <li>We count page views in aggregate only.</li>
          <li>If you subscribe, we store your email only to send the Monday report.</li>
          <li>We never sell, rent, or trade your information.</li>
        </ul>

        <h2>Visiting the site: cookie-free page counts</h2>
        <p>
          Satsquatch does not set tracking cookies and does not use Google Analytics, ad pixels, or similar third-party trackers. To see which pages are useful, a small script on each page tells our server which page was viewed, which website the visit came from (only the site name, like <em>google.com</em> or <em>reddit.com</em>, never the full link), and a campaign tag if the link had one. We store these as daily totals per page and per source in a table called <code>pageview_sources</code> (plus daily totals per page). We do not store your IP address, device identifiers, or anything that ties a visit to you. To carry that campaign tag from the landing page to a signup or an outbound click, your browser keeps it in session storage for that tab only. It is not a cookie, it is never sent to anyone else, and it is cleared when the tab closes.
        </p>

        <h2>Newsletter: the Satsquatch Monday report</h2>
        <p>
          If you subscribe, we store your email address, the page you signed up from, the date, and the campaign tag from the link that brought you to the site, if there was one. Subscribers are stored in our Neon Postgres database and managed for delivery with Resend, our email delivery provider. We use your email only to send the weekly Monday report. By subscribing, you agree to receive it. Every issue has a one-click unsubscribe link that works immediately, and unsubscribed addresses are kept only so we don&apos;t email them again. We never sell or share subscriber emails for marketing.
        </p>

        <h2>Forms: fee reports and sponsor inquiries</h2>
        <p>
          If you <Link href="/report">report a fee change</Link>, we store what changed, the platform, any source link, and your email if you choose to leave one. If you send a <Link href="/sponsor">sponsor inquiry</Link>, we store your name, email, company, and message. We use these only to review the report or reply to your inquiry. Searches on the directory that return no results may be logged as plain search text (no identity attached) so we know what people are looking for.
        </p>

        <h2>Outbound and affiliate links</h2>
        <p>
          Links to platforms go through <code>/go/</code> redirects on our site. When someone clicks one, we log which platform was clicked, the destination, the page on our site the click came from, and the campaign tag from the link that brought them to the site, if there was one, so we can count clicks. We don&apos;t attach your identity to it. Some outbound links may become referral (affiliate) links, which means the platform may pay us a commission at no cost to you; that never changes the rankings. Once you land on another company&apos;s site, its own privacy policy applies.
        </p>

        <h2>Where data is stored</h2>
        <p>
          The site runs on Vercel and stores data in Neon Postgres. Newsletter delivery uses Resend. These providers process data only to run the service. Our hosting providers may keep standard technical server logs for security and reliability.
        </p>

        <h2>Your choices</h2>
        <p>
          You can unsubscribe from the newsletter in one click from any issue. You can ask what personal information we hold about you (normally just your email, if you subscribed or wrote to us) or ask us to delete it by using the <Link href="/contact">contact page</Link> or the <Link href="/report">report form</Link>. We follow Canada&apos;s Personal Information Protection and Electronic Documents Act (PIPEDA) and the anti-spam law (CASL).
        </p>

        <h2>Changes</h2>
        <p>If this policy changes, we&apos;ll update this page and the date above.</p>
        <p className="small muted">
          Questions? See <Link href="/contact">Contact</Link> or <Link href="/about">About Satsquatch</Link>.
        </p>
      </div>
    </div>
  );
}
