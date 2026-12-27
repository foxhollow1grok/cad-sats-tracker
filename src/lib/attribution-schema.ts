import { q } from "@/lib/db";

// Nullable attribution columns on signups and sponsor_clicks.
//
// DEPLOY NOTE: nothing here runs until this code is deployed and a signup or /go/ click arrives.
// The first attributed write on each server instance runs idempotent
//   ALTER TABLE ... ADD COLUMN IF NOT EXISTS ...
// statements (safe to run repeatedly, adds nullable columns only, never rewrites or deletes rows).
// Existing inserts keep working before the columns exist: writers fall back to the legacy INSERT
// if Postgres reports an undefined column, then add the columns and retry once.
// Equivalent manual migration, if preferred before deploy:
//   ALTER TABLE signups ADD COLUMN IF NOT EXISTS utm_source TEXT;
//   ALTER TABLE signups ADD COLUMN IF NOT EXISTS utm_medium TEXT;
//   ALTER TABLE signups ADD COLUMN IF NOT EXISTS utm_campaign TEXT;
//   ALTER TABLE sponsor_clicks ADD COLUMN IF NOT EXISTS utm_source TEXT;
//   ALTER TABLE sponsor_clicks ADD COLUMN IF NOT EXISTS utm_medium TEXT;
//   ALTER TABLE sponsor_clicks ADD COLUMN IF NOT EXISTS utm_campaign TEXT;

let ready: Promise<void> | null = null;

export function ensureAttributionColumns(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      for (const table of ["signups", "sponsor_clicks"]) {
        for (const col of ["utm_source", "utm_medium", "utm_campaign"]) {
          await q(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${col} TEXT`);
        }
      }
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

export function isUndefinedColumn(e: unknown): boolean {
  const code = (e as { code?: string } | null)?.code;
  const msg = e instanceof Error ? e.message : String(e);
  return code === "42703" || /column .* does not exist|undefined_column/i.test(msg);
}

/**
 * Run an attributed INSERT. If the attribution columns do not exist yet, add them and retry once.
 * If adding them fails, fall back to the legacy INSERT so the signup / click is still recorded.
 */
export async function writeWithAttribution<T>(attributed: () => Promise<T>, legacy: () => Promise<T>): Promise<T> {
  try {
    return await attributed();
  } catch (e) {
    if (!isUndefinedColumn(e)) throw e;
  }
  try {
    await ensureAttributionColumns();
    return await attributed();
  } catch {
    return await legacy();
  }
}
