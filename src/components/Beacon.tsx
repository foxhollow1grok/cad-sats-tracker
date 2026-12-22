"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Cookie-free page-view beacon. Sends the path plus, for traffic-source stats only,
// document.referrer and utm_source. The server keeps just the referrer hostname.
export default function Beacon() {
  const path = usePathname();
  useEffect(() => {
    if (!path) return;
    let utm = "";
    try { utm = new URLSearchParams(window.location.search).get("utm_source") || ""; } catch { /* ignore */ }
    const body = JSON.stringify({ path, ref: document.referrer || "", utm: utm.slice(0, 100) });
    try {
      if (navigator.sendBeacon) navigator.sendBeacon("/api/pv", new Blob([body], { type: "application/json" }));
      else fetch("/api/pv", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
    } catch { /* ignore */ }
  }, [path]);
  return null;
}
