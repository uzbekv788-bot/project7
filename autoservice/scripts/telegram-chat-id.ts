/**
 * Before the webhook is set: write any message to the bot, then run
 *   npm run telegram:chat-id
 * It reads the latest update and stores TELEGRAM_ADMIN_CHAT_ID in .env.local.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN не задан в .env.local");
  const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates?timeout=30`);
  const data = (await res.json()) as {
    ok: boolean;
    description?: string;
    result?: { message?: { chat: { id: number; title?: string; username?: string } } }[];
  };
  if (!data.ok)
    throw new Error(
      data.description ?? "getUpdates failed (webhook уже установлен? тогда напишите боту /id)",
    );
  const chat = [...(data.result ?? [])].reverse().find((u) => u.message)?.message?.chat;
  if (!chat) throw new Error("Сообщений нет. Напишите боту /start и повторите");
  const file = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
  const line = `TELEGRAM_ADMIN_CHAT_ID=${chat.id}`;
  const next = /^TELEGRAM_ADMIN_CHAT_ID=.*$/m.test(file)
    ? file.replace(/^TELEGRAM_ADMIN_CHAT_ID=.*$/m, line)
    : `${file.trimEnd()}\n${line}\n`;
  writeFileSync(".env.local", next, { mode: 0o600 });
  console.log(
    `Заявки будут приходить в чат ${chat.title ?? chat.username ?? chat.id} (${chat.id})`,
  );
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chat.id,
      text: "Сюда будут приходить заявки с сайта Usta Servis.",
    }),
  });
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
