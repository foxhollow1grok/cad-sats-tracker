"use client";
import { useEffect, useState } from "react";

export default function SponsorBar() {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (localStorage.getItem("sponsorbar:closed") === "1") setOpen(false);
  }, []);
  if (!open) return null;
  return (
    <div className="sponsorbar" role="complementary" aria-label="Sponsor">
      <div className="wrap">
        <span className="tag">Sponsor</span>
        <a href="/sponsor">Your brand here — sponsor this site</a>
        <button aria-label="Close sponsor bar" onClick={() => { localStorage.setItem("sponsorbar:closed", "1"); setOpen(false); }}>×</button>
      </div>
    </div>
  );
}
