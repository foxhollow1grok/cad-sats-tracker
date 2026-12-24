import type { CSSProperties } from "react";
import type { Entry } from "@/lib/types";

type TileEntry = Pick<Entry, "monogram" | "brand_color" | "name">;

/**
 * 24x24 dark obsidian monogram tile accented with the platform's signature colour.
 * Deliberately not a logo: no third-party trademarked artwork is downloaded or embedded.
 */
export default function Monogram({ entry, size = 24 }: { entry: TileEntry; size?: 24 | 28 }) {
  if (!entry.monogram) return null;
  const style = { "--brand": entry.brand_color ?? "#C59F6B" } as CSSProperties;
  return (
    <span className={size === 28 ? "mono-tile lg" : "mono-tile"} style={style} aria-hidden="true" title={entry.name}>
      {entry.monogram}
    </span>
  );
}
