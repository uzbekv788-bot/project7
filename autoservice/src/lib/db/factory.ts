import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DB = PgDatabase<PgQueryResultHKT, typeof schema> & { $client: any };

export function cleanConnectionString(url: string): string {
  return url.replace(/([?&])channel_binding=[^&]*&?/, "$1").replace(/[?&]$/, "");
}

export function isNeonUrl(url: string): boolean {
  return /\.neon\.tech[:/]/.test(url) || /\.neon\.build[:/]/.test(url);
}

/**
 * Neon is reached over HTTPS (works from serverless and from sandboxes without raw TCP),
 * any other Postgres (local tests) through node-postgres.
 */
export function createDb(url: string): { db: DB; kind: "neon" | "pg"; close: () => Promise<void> } {
  if (isNeonUrl(url)) {
    const db = drizzleNeon(neon(url), { schema }) as unknown as DB;
    return { db, kind: "neon", close: async () => {} };
  }
  const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const pool = new Pool({
    connectionString: cleanConnectionString(url),
    ssl: isLocal ? false : { rejectUnauthorized: true },
    max: 5,
    idleTimeoutMillis: 20_000,
  });
  const db = drizzlePg(pool, { schema }) as unknown as DB;
  return { db, kind: "pg", close: () => pool.end() };
}

/** Normalizes db.execute() results of both drivers */
export function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  return ((result as { rows?: T[] }).rows ?? []) as T[];
}
