import type { Metadata } from "next";
import { pageOg } from "@/lib/og";
import { getEntries } from "@/lib/entries";
import AjaxForm from "@/components/AjaxForm";

export const revalidate = 300;
export const metadata: Metadata = { title: "Report a fee change", description: "Tell us about a new fee, spread or promo on a Canadian bitcoin platform or ETF. Add a link to the source and we will check it and update the comparison.", alternates: { canonical: "/report" }, ...pageOg("Report a fee change", "Tell us about a new fee, spread or promo on a Canadian bitcoin platform or ETF. Add a link to the source and we will check it and update the comparison.", "/report") };

export default async function Page({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const [{ p }, entries] = await Promise.all([searchParams, getEntries()]);
  return (
    <div style={{ maxWidth: 620 }}>
      <section className="hero"><h1>Report a fee change</h1><p>Saw a new fee, spread or promo? We check every report against the provider&apos;s own page before changing anything.</p></section>
      <div className="card">
        <AjaxForm action="/api/report" submitLabel="Send report">
          <label>Platform
            <select name="entry_slug" defaultValue={p ?? ""}>
              <option value="">Other / not listed</option>
              {entries.map((e) => <option key={e.slug} value={e.slug}>{e.name}</option>)}
            </select>
          </label>
          <label>Platform name (if not listed)<input name="platform_name" maxLength={120} /></label>
          <label>What changed?<textarea name="what_changed" required maxLength={2000} placeholder="e.g. NDAX trading fee is now 0.15% as of Jan 1" /></label>
          <label>Link to the source (provider page)<input name="source_url" type="url" placeholder="https://" /></label>
          <label>Your email (optional, if you want a reply)<input name="email" type="email" autoComplete="email" /></label>
        </AjaxForm>
      </div>
    </div>
  );
}
