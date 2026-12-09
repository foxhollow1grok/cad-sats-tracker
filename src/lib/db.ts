import { neon } from "@neondatabase/serverless";

let _sql: ReturnType<typeof neon> | null = null;

export function hasDb() {
  return !!process.env.DATABASE_URL;
}

export function sql() {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    _sql = neon(url);
  }
  return _sql;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function q<T = any>(text: string, params: unknown[] = []): Promise<T[]> {
  const rows = await sql().query(text, params);
  return rows as T[];
}

export async function logError(where: string, err: unknown) {
  const message = err instanceof Error ? `${err.message}` : String(err);
  console.error(`[${where}]`, message);
  try {
    if (hasDb()) await q("INSERT INTO errors (where_, message) VALUES ($1, $2)", [where, message.slice(0, 2000)]);
  } catch {
    // never throw from the error logger
  }
}
