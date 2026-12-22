import type { Metadata } from "next";
import { pageOg } from "@/lib/og";
import { q } from "@/lib/db";
import AjaxForm from "@/components/AjaxForm";
import { SPONSOR_PRICE_CAD } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sponsor Satsquatch", description: "Reach Canadians who are actively comparing where to buy bitcoin. One sponsor a week, site plus newsletter.", alternates: { canonical: "/sponsor" }, ...pageOg("Sponsor Satsquatch", "Reach Canadians who are actively comparing where to buy bitcoin. One sponsor a week, site plus newsletter.", "/sponsor") };

export default async function Page() {
  const [pv30, pvAll, subs, clicks, since, weeks] = await Promise.all([
    q("SELECT COALESCE(SUM(views),0)::int AS n FROM pageviews WHERE day >= (now() AT TIME ZONE 'America/Toronto')::date - 30"),
    q("SELECT COALESCE(SUM(views),0)::int AS n FROM pageviews"),
    q("SELECT COUNT(*)::int AS n FROM signups WHERE status='active'"),
    q("SELECT COUNT(*)::int AS n FROM sponsor_clicks WHERE created_at >= now() - interval '30 days'"),
    q("SELECT MIN(day) AS d FROM pageviews"),
    q("SELECT week_start, status FROM sponsor_weeks WHERE week_start >= (now() AT TIME ZONE 'America/Toronto')::date ORDER BY week_start LIMIT 6"),
  ]);
  const sinceStr = since[0]?.d ? new Date(since[0].d).toISOString().slice(0, 10) : null;
  return (
    <>
      <section className="hero">
        <h1>Sponsor Satsquatch</h1>
        <p>One sponsor per week, shown in the bar at the top of every page and in the Monday email. Starting at <strong>C${SPONSOR_PRICE_CAD}/week</strong>.</p>
      </section>
      <h2>Real numbers (live from our database)</h2>
      <div className="stats">
        <div className="stat"><b>{pv30[0].n.toLocaleString("en-CA")}</b><span className="small muted">Pageviews, last 30 days</span></div>
        <div className="stat"><b>{pvAll[0].n.toLocaleString("en-CA")}</b><span className="small muted">Pageviews, all time</span></div>
        <div className="stat"><b>{subs[0].n.toLocaleString("en-CA")}</b><span className="small muted">Newsletter subscribers</span></div>
        <div className="stat"><b>{clicks[0].n.toLocaleString("en-CA")}</b><span className="small muted">Outbound clicks, 30 days</span></div>
      </div>
      <p className="small muted" style={{ marginTop: 8 }}>We&apos;re a brand-new site{sinceStr ? <> (counting since {sinceStr})</> : null}, so these numbers are small and honest. We count pageviews ourselves and filter out obvious bots. Early sponsors get the lowest price we&apos;ll ever offer.</p>
      <div className="grid2" style={{ marginTop: 12 }}>
        <div className="card">
          <h3>Get in touch</h3>
          <AjaxForm action="/api/sponsor-inquiry" submitLabel="Send">
            <label>Your name<input name="name" required maxLength={120} autoComplete="name" /></label>
            <label>Email<input name="email" type="email" required autoComplete="email" /></label>
            <label>Company<input name="company" maxLength={160} /></label>
            <label>What would you like to promote?<textarea name="message" maxLength={3000} /></label>
          </AjaxForm>
        </div>
        <div className="card">
          <h3>Upcoming weeks</h3>
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
            {weeks.map((w) => <li key={String(w.week_start)}>Week of {new Date(w.week_start).toISOString().slice(0, 10)}: {w.status === "available" ? "open" : w.status}</li>)}
          </ul>
          <p className="small muted" style={{ marginTop: 8 }}>No checkout yet: we&apos;ll confirm by email and invoice. Crypto platforms must be registered to serve Canadians.</p>
        </div>
      </div>
    </>
  );
}
