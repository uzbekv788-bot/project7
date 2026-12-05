import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { createDb, rowsOf } from "../src/lib/db/factory";
import * as schema from "../src/lib/db/schema";
import { defaultReviews, defaultServices, defaultSettings } from "../src/lib/content/defaults";
import { qaSeed } from "../src/lib/content/qa-seed";

config({ path: process.env.ENV_FILE ?? ".env.local", quiet: true });

/** Idempotent: fills only empty tables. RESET=1 wipes content tables first. */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL не задан");
  const { db, close } = createDb(url);

  if (process.env.RESET === "1") {
    await db.execute(
      sql`TRUNCATE site_settings, services, reviews, qa_entries, chat_messages, chat_sessions, feedback RESTART IDENTITY CASCADE`,
    );
    console.log("Таблицы очищены");
  }

  const count = async (table: string) =>
    Number(
      rowsOf<{ n: number }>(await db.execute(sql.raw(`select count(*)::int as n from ${table}`)))[0]
        .n,
    );

  await db
    .insert(schema.siteSettings)
    .values({ key: "site", value: defaultSettings })
    .onConflictDoNothing();

  if ((await count("services")) === 0) {
    await db.insert(schema.services).values(defaultServices.map(({ id: _id, ...s }) => s));
    console.log(`Услуги: ${defaultServices.length}`);
  }
  if ((await count("reviews")) === 0) {
    await db
      .insert(schema.reviews)
      .values(
        defaultReviews.map(({ id: _id, createdAt, ...r }) => ({
          ...r,
          createdAt: new Date(createdAt),
        })),
      );
    console.log(`Отзывы: ${defaultReviews.length}`);
  }
  if ((await count("qa_entries")) === 0) {
    await db
      .insert(schema.qaEntries)
      .values(qaSeed.map((q) => ({ ...q, source: "admin" as const })));
    console.log(`Ответы: ${qaSeed.length}`);
  }
  console.log("Seed готов");
  await close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
