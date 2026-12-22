// Monday newsletter CLI.
//   node scripts/newsletter.mjs dry-run                 build + save the issue, write newsletter/<issue>.html/.txt (never sends)
//   node scripts/newsletter.mjs test                    send ONE test issue to the test recipient (owner inbox) via the deployed admin endpoint
//   node scripts/newsletter.mjs audience --confirm "SEND TO AUDIENCE"   guarded; sends to active subscribers only when ALL guards pass (currently off)
// Options: --base https://cad-sats-tracker.vercel.app (default), --local (build locally against DATABASE_URL instead of calling the site), --issue YYYY-MM-DD
// Reads ADMIN_TOKEN / DATABASE_URL from env, falling back to /home/box/agent-data/secrets/cad-sats-tracker.env (parsed with node, not `source`).
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const mode = args.find((a) => !a.startsWith("--")) || "dry-run";
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const local = args.includes("--local");
const base = (opt("--base") || "https://cad-sats-tracker.vercel.app").replace(/\/$/, "");

function loadSecrets() {
  const f = "/home/box/agent-data/secrets/cad-sats-tracker.env";
  const out = {};
  if (fs.existsSync(f)) for (const l of fs.readFileSync(f, "utf8").split("\n")) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]]) out[m[1]] = m[2]; }
  return out;
}
const secrets = loadSecrets();
const ADMIN = process.env.ADMIN_TOKEN || secrets.ADMIN_TOKEN;
if (!["dry-run", "test", "audience"].includes(mode)) { console.error("mode must be dry-run | test | audience"); process.exit(2); }
if (!ADMIN) { console.error("ADMIN_TOKEN not available"); process.exit(2); }

if (local) {
  if (!process.env.DATABASE_URL && secrets.DATABASE_URL) process.env.DATABASE_URL = secrets.DATABASE_URL;
  const { buildIssue, saveIssue } = await import("../src/lib/newsletter.ts");
  const issue = await buildIssue(opt("--issue"));
  await saveIssue(issue).catch(() => null);
  writeFiles(issue.data.issueKey, issue.html, issue.text);
  console.log(JSON.stringify({ mode: "dry-run (local)", issue_key: issue.data.issueKey, subject: issue.subject }, null, 1));
  process.exit(0);
}

const body = { mode, confirm: opt("--confirm"), issue: opt("--issue") };
if (opt("--to")) body.to = opt("--to");
const r = await fetch(`${base}/api/admin/newsletter`, { method: "POST", headers: { Authorization: `Bearer ${ADMIN}`, "content-type": "application/json" }, body: JSON.stringify(body) });
const j = await r.json().catch(() => ({}));
if (j.html) writeFiles(j.issue_key, j.html, j.text);
// Drop the rendered email bodies from stdout; they are already written to newsletter/.
const rest = { ...j };
delete rest.html;
delete rest.text;
console.log(JSON.stringify({ http: r.status, ...rest }, null, 1));
process.exit(r.ok ? 0 : 1);

function writeFiles(key, html, text) {
  const dir = path.resolve("newsletter");
  fs.mkdirSync(dir, { recursive: true });
  if (html) fs.writeFileSync(path.join(dir, `${key}.html`), html);
  if (text) fs.writeFileSync(path.join(dir, `${key}.txt`), text);
  console.log(`wrote newsletter/${key}.html and .txt`);
}
