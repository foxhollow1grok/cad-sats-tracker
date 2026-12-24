import type { Entry } from "@/lib/types";
import QualifierBadge from "./QualifierBadge";

/** Compact custody / rail / privacy tags for a platform. Renders nothing for ETFs and brokers. */
export default function Qualifiers({ entry, showBatched = false }: { entry: Pick<Entry, "custody" | "rails" | "privacy">; showBatched?: boolean }) {
  const rails = entry.rails ?? [];
  const privacy = entry.privacy ?? [];
  const payjoin = privacy.some((p) => p.kind === "payjoin");
  const batched = showBatched && privacy.some((p) => p.kind === "batched");
  if (!entry.custody && rails.length === 0) return null;
  return (
    <span className="quals">
      {entry.custody === "non_custodial" && <QualifierBadge kind="non_custodial" />}
      {rails.includes("lightning") && <QualifierBadge kind="lightning" />}
      {rails.includes("liquid") && <QualifierBadge kind="liquid" />}
      {payjoin && <QualifierBadge kind="payjoin" />}
      {batched && <QualifierBadge kind="batched" />}
    </span>
  );
}
