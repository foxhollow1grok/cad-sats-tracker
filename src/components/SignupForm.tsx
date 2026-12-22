import AjaxForm from "./AjaxForm";

export default function SignupForm({ source = "home" }: { source?: string }) {
  return (
    <div className="card signup">
      <p className="signup-kicker">Free weekly dispatch</p>
      <h3>The Satsquatch Monday report</h3>
      <p className="small muted">Every Monday: the cheapest place to buy C$100 of bitcoin that week, any fee or promo changes, and a one-line price recap in CAD. Free.</p>
      <AjaxForm action="/api/subscribe" submitLabel="Subscribe" inline>
        <input type="hidden" name="source" value={source} />
        <input type="email" name="email" placeholder="you@email.com" aria-label="Email address" required autoComplete="email" />
      </AjaxForm>
    </div>
  );
}
