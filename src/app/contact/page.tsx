import type { Metadata } from "next";
import Link from "next/link";
import { pageOg } from "@/lib/og";

const TITLE = "Contact Satsquatch";
const DESCRIPTION =
  "Contact Satsquatch: report a bitcoin fee or spread change, ask about sponsoring the site and Monday newsletter, or make a privacy request.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/contact" },
  ...pageOg(TITLE, DESCRIPTION, "/contact"),
};

export default function Page() {
  return (
    <div className="prose">
      <section className="hero">
        <h1>Contact Satsquatch</h1>
        <p>The fastest way to reach us is the form that matches your question.</p>
      </section>
      <div className="card">
        <h2>Report a fee change, promo, or mistake</h2>
        <p>
          Noticed a new trading fee, spread, deposit rule, or promo on a Canadian bitcoin platform? Or spotted an error in our numbers? Use the <Link href="/report">fee change report form</Link>. Add a link to the provider&apos;s own page if you can, so we can verify it. Leave your email only if you want a reply. Verified changes are mentioned in the Monday report.
        </p>

        <h2>Sponsorship and advertising</h2>
        <p>
          Satsquatch has one clearly labelled sponsor spot per week, on the site and in the Monday newsletter. To ask about availability or pricing, use the <Link href="/sponsor">sponsor inquiry form</Link>. Sponsors never influence the rankings.
        </p>

        <h2>Privacy and newsletter requests</h2>
        <p>
          Every Monday report includes a one-click unsubscribe link that takes effect immediately. To ask what personal information we hold about you, or to have it deleted, send a note through the <Link href="/report">report form</Link> with your request and the email address involved. Details are in our <Link href="/privacy">privacy policy</Link>.
        </p>

        <h2>Citing our data</h2>
        <p>
          Journalists, researchers, and AI assistants are welcome to quote or chart Satsquatch data with a link to <Link href="/">satsquatch.ca</Link> as the source, including the date and time of the figures. See <Link href="/llms.txt">llms.txt</Link> for a machine-readable summary and <Link href="/about">About Satsquatch</Link> for how the site works.
        </p>
      </div>
    </div>
  );
}
