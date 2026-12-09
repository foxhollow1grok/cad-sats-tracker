import { ImageResponse } from "next/og";

export const alt = "CAD Sats Tracker: how many sats does C$100 get you?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OG() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#16181d", color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 72, height: 72, borderRadius: 36, background: "#f7931a", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44, fontWeight: 900 }}>B</div>
          <div style={{ fontSize: 40, fontWeight: 800 }}>CAD Sats Tracker</div>
        </div>
        <div style={{ fontSize: 76, fontWeight: 800, marginTop: 40, lineHeight: 1.1 }}>How many sats does C$100 get you?</div>
        <div style={{ fontSize: 34, marginTop: 24, color: "#ffd39b" }}>Live in Canada · fees + spreads included · ETFs too</div>
      </div>
    ),
    size
  );
}
