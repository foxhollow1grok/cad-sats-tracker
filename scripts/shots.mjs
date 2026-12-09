// Usage: BASE=https://... OUT=/path node scripts/shots.mjs
import { chromium } from "playwright";
const BASE = (process.env.BASE || "http://localhost:3000").replace(/\/$/, "");
const OUT = process.env.OUT || "./shots";
const pages = [["home", "/"], ["platform-shakepay", "/platforms/shakepay"], ["calculator", "/calculator"]];
const sizes = [["phone", { width: 390, height: 844 }, 3], ["desktop", { width: 1280, height: 900 }, 1]];
const browser = await chromium.launch();
for (const [sname, viewport, dpr] of sizes) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr === 3 ? 2 : 1, isMobile: sname === "phone", hasTouch: sname === "phone" });
  const page = await ctx.newPage();
  for (const [pname, path] of pages) {
    await page.goto(BASE + path, { waitUntil: "networkidle" });
    await page.screenshot({ path: `${OUT}/${pname}-${sname}.png` });
    await page.screenshot({ path: `${OUT}/${pname}-${sname}-full.png`, fullPage: true });
    console.log("saved", pname, sname);
  }
  await ctx.close();
}
await browser.close();
