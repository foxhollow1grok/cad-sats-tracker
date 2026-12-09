"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

export default function Beacon() {
  const path = usePathname();
  useEffect(() => {
    if (!path) return;
    const body = JSON.stringify({ path });
    try {
      if (navigator.sendBeacon) navigator.sendBeacon("/api/pv", new Blob([body], { type: "application/json" }));
      else fetch("/api/pv", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
    } catch { /* ignore */ }
  }, [path]);
  return null;
}
