import "server-only";
import { createDb, type DB } from "./factory";

export type { DB };

const globalForDb = globalThis as unknown as { __db?: DB };

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getDb(): DB {
  if (globalForDb.__db) return globalForDb.__db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL не задан");
  globalForDb.__db = createDb(url).db;
  return globalForDb.__db;
}
