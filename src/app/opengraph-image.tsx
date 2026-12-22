import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "Satsquatch: track down the cheapest bitcoin in Canada";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Alt 2 palette: Sanzo Wada Orange (boss) #F37420, Ink Black #111314, Cossack Green #437742, Sanzo Wada Maple #C59F6B.
export default async function OG() {
  const root = process.cwd();
  const [logo, display, cond, body] = await Promise.all([
    readFile(join(root, "src/app/logo-lockup-dark.png")),
    readFile(join(root, "src/fonts/ArchivoBlack-Regular.ttf")),
    readFile(join(root, "src/fonts/BarlowCondensed-Bold.ttf")),
    readFile(join(root, "src/fonts/Inter-Regular.ttf")),
  ]);
  const logoSrc = "data:image/png;base64," + logo.toString("base64");
  const ORANGE = "#F37420", BLACK = "#111314", VIRIDIAN = "#437742", CINNAMON = "#C59F6B", INK = "#F6F3EE";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: BLACK, color: INK, fontFamily: "Inter" }}>
        {/* Left: black field with the headline */}
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "56px 48px 52px 64px" }}>
          <img src={logoSrc} alt="Satsquatch" width={400} height={95} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "center", fontFamily: "Barlow Condensed", fontSize: 28, letterSpacing: 5, color: CINNAMON, textTransform: "uppercase" }}>
              <div style={{ width: 34, height: 4, background: CINNAMON, marginRight: 14 }} />
              Canadian bitcoin field guide
            </div>
            <div style={{ display: "flex", flexDirection: "column", fontFamily: "Archivo Black", fontSize: 70, lineHeight: 1.02, marginTop: 18, letterSpacing: -2 }}>
              <span>Track down the</span>
              <span style={{ color: ORANGE }}>cheapest bitcoin</span>
              <span>in Canada.</span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", fontSize: 26, color: "#C9CBC5" }}>
            <div style={{ display: "flex", alignItems: "center", background: VIRIDIAN, color: "#FFFFFF", fontFamily: "Barlow Condensed", fontSize: 24, letterSpacing: 3, padding: "4px 12px", borderRadius: 6, marginRight: 14 }}>LIVE</div>
            Fees + spreads included · satsquatch.ca
          </div>
        </div>
        {/* Right: boss-orange panel */}
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: 400, background: ORANGE, color: BLACK, padding: "0 44px", borderLeft: "10px solid #D45B0E" }}>
          <div style={{ fontFamily: "Barlow Condensed", fontSize: 30, letterSpacing: 5, textTransform: "uppercase" }}>The hunt</div>
          <div style={{ fontFamily: "Archivo Black", fontSize: 44, lineHeight: 1.05, marginTop: 14 }}>How many sats does</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", background: BLACK, color: ORANGE, fontFamily: "Archivo Black", fontSize: 84, borderRadius: 18, padding: "14px 44px", margin: "18px 0", letterSpacing: -1 }}>C$100</div>
          <div style={{ fontFamily: "Archivo Black", fontSize: 44, lineHeight: 1.05 }}>get you?</div>
          <div style={{ fontSize: 24, marginTop: 22, fontWeight: 600 }}>Ranked live across Canadian exchanges, apps & ETFs</div>
        </div>
      </div>
    ),
    { ...size, fonts: [
      { name: "Archivo Black", data: display, weight: 400, style: "normal" },
      { name: "Barlow Condensed", data: cond, weight: 700, style: "normal" },
      { name: "Inter", data: body, weight: 400, style: "normal" },
    ] }
  );
}
