"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import {
  ATTRIBUTION_STORAGE_KEY,
  decorateGoHref,
  extractAttribution,
  hasAttribution,
  nextAttribution,
  parseStoredAttribution,
  type Attribution,
} from "@/lib/attribution";

// Cookie-free campaign attribution. Keeps the latest utm_source/utm_medium/utm_campaign seen in this tab
// in sessionStorage, and copies it onto internal /go/ links so outbound clicks carry the campaign.
// sessionStorage never leaves the browser on its own and is cleared when the tab closes.

function readStored(): Attribution {
  try {
    return parseStoredAttribution(window.sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function currentAttribution(): Attribution {
  let fromUrl: Attribution = {};
  try {
    fromUrl = extractAttribution(new URLSearchParams(window.location.search));
  } catch {
    /* ignore */
  }
  const next = nextAttribution(readStored(), fromUrl);
  if (hasAttribution(fromUrl)) {
    try {
      window.sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage blocked: attribution just won't persist across pages */
    }
  }
  return next;
}

function decorateGoLinks(attr: Attribution) {
  if (!hasAttribution(attr)) return;
  const links = document.querySelectorAll<HTMLAnchorElement>('a[href^="/go/"], a[href*="/go/"]');
  links.forEach((a) => {
    const href = a.getAttribute("href");
    if (!href) return;
    const next = decorateGoHref(href, attr, window.location.origin);
    if (next !== href) a.setAttribute("href", next);
  });
}

export default function AttributionTracker() {
  const path = usePathname();
  useEffect(() => {
    const attr = currentAttribution();
    if (!hasAttribution(attr)) return;
    decorateGoLinks(attr);
    // Catch links rendered later (client navigation, streaming).
    const obs = new MutationObserver(() => decorateGoLinks(attr));
    obs.observe(document.body, { childList: true, subtree: true });
    // Decorate right before a click or keyboard activation, in case the observer has not run yet.
    const onActivate = () => decorateGoLinks(attr);
    document.addEventListener("pointerdown", onActivate, true);
    document.addEventListener("keydown", onActivate, true);
    return () => {
      obs.disconnect();
      document.removeEventListener("pointerdown", onActivate, true);
      document.removeEventListener("keydown", onActivate, true);
    };
  }, [path]);
  return null;
}
