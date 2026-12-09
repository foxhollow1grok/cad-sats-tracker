// Usage: BASE=https://... ADMIN_TOKEN=... node scripts/smoke.mjs
// Writes clearly-marked test rows (emails @smoke-test.cadsats.dev). Clean up with scripts/smoke-cleanup.sql.
const BASE = (process.env.BASE || "http://localhost:3000").replace(/\/$/, "");
const TOKEN = process.env.ADMIN_TOKEN || "";
const H = process.env.BYPASS ? { "x-vercel-protection-bypass": process.env.BYPASS } : {};
let fails = 0;
const ok = (c, m) => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) fails++; };
const get = (p, o = {}) => fetch(BASE + p, { ...o, headers: { ...H, ...(o.headers || {}) } });
const post = (p, body, headers = {}) => get(p, { method: "POST", headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0 smoke", ...headers }, body: JSON.stringify(body) });
const admin = (p, o = {}) => get(p, { ...o, headers: { Authorization: `Bearer ${TOKEN}`, "content-type": "application/json", ...(o.headers || {}) } });

for (const p of ["/", "/calculator", "/platforms", "/platforms/ndax", "/platforms/fbtc", "/sponsor", "/report", "/methodology", "/sitemap.xml", "/robots.txt", "/opengraph-image"]) {
  const r = await get(p); ok(r.status === 200, `GET ${p} -> ${r.status}`);
}
const home = await (await get("/")).text();
const m = home.replace(/<[^>]+>/g, "").match(/([\d,]{5,}) sats/);
ok(!!m, `home shows a live sats number (${m ? m[1] : "none"})`);
ok(/Live/.test(home), "home has a Live badge");
const pr = await (await get("/api/prices")).json();
ok(pr.mid > 1000 && pr.quotes.kraken && pr.quotes.ndax, `prices api mid=${Math.round(pr.mid)} sources=${Object.keys(pr.quotes).join(",")}`);

const stamp = Date.now();
let r = await post("/api/subscribe", { email: `test@mailinator.com` }); ok(r.status === 400, "subscribe rejects disposable/junk email");
r = await post("/api/subscribe", { email: `someone@example.com` }); ok(r.status === 400, "subscribe rejects example.com");
r = await post("/api/subscribe", { email: `smoke${stamp}@smoke-test.cadsats.dev`, source: "smoke" }); ok(r.status === 200, `subscribe accepts real-looking email -> ${r.status}`);
r = await post("/api/report", { entry_slug: "ndax", what_changed: "SMOKE TEST: please ignore, automated check", source_url: "https://ndax.io/fees" }); ok(r.status === 200, "fee report saved");
r = await post("/api/sponsor-inquiry", { name: "SMOKE TEST", email: `smoke${stamp}@smoke-test.cadsats.dev`, message: "automated check, ignore" }); ok(r.status === 200, "sponsor inquiry saved");
r = await post("/api/search-miss", { query: `smoketest${stamp}` }); ok(r.status === 204, "zero-result search logged");

for (const p of ["/api/admin/queue", "/api/admin/stats", "/api/admin/searches", "/api/admin/sponsors"]) {
  const a = await get(p); ok(a.status === 401, `${p} without token -> ${a.status}`);
  const b = await get(p, { headers: { Authorization: "Bearer wrong-token-wrong-token-wrong" } }); ok(b.status === 401, `${p} wrong token -> ${b.status}`);
}
const a2 = await post("/api/admin/approve", { id: 1, action: "reject" }); ok(a2.status === 401, `/api/admin/approve without token -> ${a2.status}`);

if (TOKEN) {
  const before = await (await admin("/api/admin/stats")).json();
  const g = await get("/go/ndax", { redirect: "manual", headers: { "user-agent": "Mozilla/5.0 smoke" } });
  ok(g.status === 302 && (g.headers.get("location") || "").startsWith("https://ndax.io"), `/go/ndax -> ${g.status} ${g.headers.get("location")}`);
  const after = await (await admin("/api/admin/stats")).json();
  ok(after.outbound_clicks === before.outbound_clicks + 1, `click logged (${before.outbound_clicks} -> ${after.outbound_clicks})`);
  const qd = await (await admin("/api/admin/queue")).json();
  ok(qd.reports.some((x) => x.what_changed.startsWith("SMOKE TEST")), `admin queue shows the report (${qd.pending} pending)`);
  const s = await (await admin("/api/admin/searches")).json();
  ok(s.zero_result_searches.some((x) => x.query === `smoketest${stamp}`), "admin searches shows the miss");
  const sp = await (await admin("/api/admin/sponsors")).json();
  ok(sp.inquiries.some((x) => x.name === "SMOKE TEST") && sp.weeks.length > 0, `admin sponsors shows inquiry + ${sp.weeks.length} weeks`);
  const rep = qd.reports.find((x) => x.what_changed.startsWith("SMOKE TEST"));
  if (rep) { const ap = await admin("/api/admin/approve", { method: "POST", body: JSON.stringify({ id: rep.id, action: "reject", note: "smoke" }) }); ok(ap.status === 200, "admin approve/reject works"); }
  ok(after.signups >= 1, `stats signups=${after.signups} pageviews_total=${after.pageviews_total}`);
}
console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
process.exit(fails ? 1 : 0);
