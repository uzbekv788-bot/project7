/**
 * Connects the bot to the deployed site:
 *   TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, NEXT_PUBLIC_SITE_URL (https) must be set.
 *   npm run telegram:setup
 */
import { config } from "dotenv";

config({ path: process.env.ENV_FILE ?? ".env.local", quiet: true });

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");

async function call(method: string, payload: unknown) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as { ok: boolean; description?: string; result?: unknown };
  console.log(method, data.ok ? "ok" : `FAILED: ${data.description}`);
  if (!data.ok) process.exitCode = 1;
  return data.result;
}

async function main() {
  if (!token || !secret || !site.startsWith("https://")) {
    throw new Error(
      "Нужны TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET и NEXT_PUBLIC_SITE_URL с https://",
    );
  }
  await call("setWebhook", {
    url: `${site}/api/telegram/webhook`,
    secret_token: secret,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });
  await call("setMyCommands", {
    commands: [
      { command: "start", description: "Открыть сервис" },
      { command: "id", description: "Показать ID чата для уведомлений" },
    ],
  });
  await call("setChatMenuButton", {
    menu_button: { type: "web_app", text: "Сервис", web_app: { url: `${site}/tg` } },
  });
  await call("setMyDescription", {
    description: "Автосервис Usta Servis в Ташкенте: цены в сумах, запись и ответы на вопросы.",
  });
  console.log(await call("getWebhookInfo", {}));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
