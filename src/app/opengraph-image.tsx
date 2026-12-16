import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "Satsquatch: track down the cheapest bitcoin in Canada";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OG() {
  const logo = await readFile(join(process.cwd(), "src/app/logo-lockup-dark.png"));
  const logoSrc = "data:image/png;base64," + logo.toString("base64");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#16181d", color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoSrc} alt="Satsquatch" width={440} height={104} />
        </div>
        <div style={{ fontSize: 76, fontWeight: 800, marginTop: 40, lineHeight: 1.1 }}>Track down the cheapest bitcoin in Canada</div>
        <div style={{ fontSize: 34, marginTop: 24, color: "#ffd39b" }}>How many sats does C$100 get you? Live · fees + spreads included</div>
      </div>
    ),
    size
  );
}
