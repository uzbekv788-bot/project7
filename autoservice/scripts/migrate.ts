import { config } from "dotenv";
import { migrate as migrateNeon } from "drizzle-orm/neon-http/migrator";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { createDb } from "../src/lib/db/factory";

config({ path: process.env.ENV_FILE ?? ".env.local", quiet: true });

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL не задан");
  const { db, kind, close } = createDb(url);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const run = (kind === "neon" ? migrateNeon : migratePg) as (db: any, c: any) => Promise<void>;
  await run(db, { migrationsFolder: "drizzle" });
  console.log(`Миграции применены (${kind})`);
  await close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
