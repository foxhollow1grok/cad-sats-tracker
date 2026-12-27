"use client";
import { useState, type ReactNode } from "react";
import { currentAttribution } from "./AttributionTracker";
import { hasAttribution } from "@/lib/attribution";

export default function AjaxForm({ action, children, submitLabel, className = "stack", inline = false }: { action: string; children: ReactNode; submitLabel: string; className?: string; inline?: boolean }) {
  const [state, setState] = useState<{ status: "idle" | "busy" | "ok" | "err"; msg?: string }>({ status: "idle" });
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setState({ status: "busy" });
    const data: Record<string, unknown> = Object.fromEntries(new FormData(form).entries());
    // Newsletter signups carry the tab's campaign tags (cookie-free sessionStorage). Other forms are unchanged.
    if (action === "/api/subscribe") {
      try {
        const attr = currentAttribution();
        if (hasAttribution(attr)) Object.assign(data, attr);
      } catch { /* ignore */ }
    }
    try {
      const r = await fetch(action, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok !== false) { setState({ status: "ok", msg: j.message || "Thanks!" }); form.reset(); }
      else setState({ status: "err", msg: j.error || "Something went wrong." });
    } catch { setState({ status: "err", msg: "Network error. Try again." }); }
  }
  return (
    <form className={className} onSubmit={onSubmit} noValidate>
      <div className="hp" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {inline ? (
        <div className="inline">{children}<button className="btn" disabled={state.status === "busy"}>{state.status === "busy" ? "…" : submitLabel}</button></div>
      ) : (
        <>{children}<div><button className="btn" disabled={state.status === "busy"}>{state.status === "busy" ? "Sending…" : submitLabel}</button></div></>
      )}
      {state.status === "ok" && <p className="msg-ok" role="status">{state.msg}</p>}
      {state.status === "err" && <p className="msg-err" role="alert">{state.msg}</p>}
    </form>
  );
}
