import Link from "next/link";
import { serializeLd, type Crumb, type Faq, type JsonLdObject } from "@/lib/jsonld";

export function JsonLd({ data }: { data: JsonLdObject }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeLd(data) }} />;
}

export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="small breadcrumbs" style={{ margin: "4px 0 8px" }}>
      <ol style={{ listStyle: "none", display: "flex", flexWrap: "wrap", gap: 6, padding: 0, margin: 0 }}>
        {crumbs.map((c, i) => (
          <li key={c.path}>
            {i > 0 && <span aria-hidden="true" className="muted" style={{ marginRight: 6 }}>/</span>}
            {i === crumbs.length - 1 ? <span aria-current="page" className="muted">{c.name}</span> : <Link href={c.path}>{c.name}</Link>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function FaqSection({ faqs, heading = "Frequently asked questions", id = "faq" }: { faqs: Faq[]; heading?: string; id?: string }) {
  if (!faqs.length) return null;
  return (
    <section className="card" aria-labelledby={id}>
      <h2 id={id} style={{ marginTop: 0 }}>{heading}</h2>
      {faqs.map((f) => (
        <div key={f.q} style={{ marginTop: 10 }}>
          <h3>{f.q}</h3>
          <p className="small" style={{ margin: 0 }}>{f.a}</p>
        </div>
      ))}
    </section>
  );
}
