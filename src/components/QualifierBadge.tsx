"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type QualifierKind = "non_custodial" | "lightning" | "liquid" | "payjoin" | "batched";

/** Plain-English one-liners so newcomers don't need to know L1/L2 jargon. */
export const QUALIFIER_TIP: Record<QualifierKind, string> = {
  lightning: "Fast, near-free Bitcoin withdrawals (Layer 2) to a Lightning wallet.",
  liquid: "Fast Bitcoin sidechain transfers with confidential amounts.",
  non_custodial: "Bitcoin goes straight to your own wallet—this platform never holds your coins.",
  payjoin: "Privacy-preserving on-chain buys (default in BULL Wallet) that make transactions harder to trace.",
  batched: "Several customers' payouts are grouped into one on-chain transaction, which keeps delivery free.",
};

export const QUALIFIER_LABEL: Record<QualifierKind, string> = {
  lightning: "⚡ Lightning",
  liquid: "Liquid",
  non_custodial: "Non-custodial",
  payjoin: "Payjoin",
  batched: "Batched payouts",
};

/**
 * Small badge that explains itself: hover (mouse) or keyboard focus shows the tip on desktop,
 * tap toggles it on mobile. Tap again, tap outside, blur, Escape or scroll dismisses it.
 * Rendered in a portal with fixed positioning and clamped to the viewport, so it never causes
 * horizontal overflow. Clicks are stopped so a badge inside a link never triggers navigation.
 */
export default function QualifierBadge({ kind, label }: { kind: QualifierKind; label?: string }) {
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const hoverOpened = useRef(false);

  const place = useCallback(() => {
    const b = btn.current, t = tip.current;
    if (!b || !t) return;
    const r = b.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const tw = t.offsetWidth, th = t.offsetHeight;
    const pad = 8;
    let left = r.left + r.width / 2 - tw / 2;
    left = Math.max(pad, Math.min(left, vw - tw - pad));
    let top = r.bottom + 6;
    if (top + th > vh - pad && r.top - th - 6 >= pad) top = r.top - th - 6;
    setPos({ top, left });
  }, []);

  useLayoutEffect(() => { if (open) place(); }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onDown = (e: PointerEvent) => { if (btn.current && !btn.current.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const text = QUALIFIER_TIP[kind];
  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`qbadge q-${kind}`}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          // A mouse hover already opened it; keep it open on click instead of instantly closing.
          if (hoverOpened.current) { hoverOpened.current = false; setOpen(true); return; }
          setOpen((o) => !o);
        }}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") { hoverOpened.current = !open; setOpen(true); } }}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") { hoverOpened.current = false; setOpen(false); } }}
        onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setOpen(true); }}
        onBlur={() => { hoverOpened.current = false; setOpen(false); }}
      >
        {label ?? QUALIFIER_LABEL[kind]}
        <span className="qinfo" aria-hidden="true">i</span>
      </button>
      {open && typeof document !== "undefined" && createPortal(
        <span ref={tip} id={id} role="tooltip" className="qtip" style={pos ? { top: pos.top, left: pos.left } : { top: -9999, left: -9999 }}>
          {text}
        </span>,
        document.body,
      )}
    </>
  );
}
