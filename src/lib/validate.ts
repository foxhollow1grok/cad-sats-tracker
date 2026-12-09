import disposable from "disposable-email-domains";

const DISPOSABLE = new Set<string>(disposable as string[]);
const JUNK_DOMAINS = new Set(["example.com", "example.org", "example.net", "test.com", "test.ca", "email.com", "domain.com", "mailinator.com", "asdf.com", "foo.com", "bar.com", "localhost"]);
const JUNK_LOCAL = /^(test|testing|asdf|qwerty|foo|bar|fake|noreply|no-reply|null|admin|abc|xxx|aaa+|123+)\d*$/i;

export function checkEmail(raw: unknown): { ok: true; email: string } | { ok: false; error: string } {
  if (typeof raw !== "string") return { ok: false, error: "Enter an email address." };
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return { ok: false, error: "That email doesn't look right." };
  const [local, domain] = email.split("@");
  if (JUNK_DOMAINS.has(domain) || domain.endsWith(".test") || domain.endsWith(".example") || domain.endsWith(".invalid")) return { ok: false, error: "Please use a real email address." };
  if (DISPOSABLE.has(domain)) return { ok: false, error: "Disposable email addresses aren't accepted." };
  if (JUNK_LOCAL.test(local)) return { ok: false, error: "Please use a real email address." };
  return { ok: true, email };
}

export function str(v: unknown, max = 2000): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s ? s.slice(0, max) : null;
}

export function isUrl(v: string | null): boolean {
  if (!v) return false;
  try { const u = new URL(v); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; }
}

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  const ct = req.headers.get("content-type") || "";
  if (ct.includes("application/json")) return (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const fd = await req.formData().catch(() => null);
  return fd ? Object.fromEntries(fd.entries()) : {};
}
