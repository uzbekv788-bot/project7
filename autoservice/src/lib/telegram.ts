import { createHmac, timingSafeEqual } from "node:crypto";
import { formatPhoneUz, splitPlate } from "@/lib/format";

export type TelegramUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
};

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Validates Telegram Mini App initData (HMAC-SHA256 with key derived from the bot token).
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export function verifyInitData(
  initData: string,
  botToken: string,
  maxAgeSeconds = 60 * 60 * 24,
  now = Date.now(),
): { ok: true; user: TelegramUser | null } | { ok: false } {
  if (!initData || !botToken) return { ok: false };
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return { ok: false };
  params.delete("hash");
  const dataCheckString = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(dataCheckString).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(hash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false };
  const authDate = Number(params.get("auth_date"));
  if (!authDate || now / 1000 - authDate > maxAgeSeconds) return { ok: false };
  let user: TelegramUser | null = null;
  try {
    const raw = params.get("user");
    user = raw ? (JSON.parse(raw) as TelegramUser) : null;
  } catch {
    user = null;
  }
  return { ok: true, user };
}

export function telegramUserLabel(u: TelegramUser | null): string | null {
  if (!u) return null;
  const name = [u.first_name, u.last_name].filter(Boolean).join(" ");
  return u.username ? `@${u.username}${name ? ` (${name})` : ""}` : name || String(u.id);
}

export type FeedbackForMessage = {
  id: number;
  name: string;
  phone: string;
  car?: string | null;
  plate?: string | null;
  service?: string | null;
  message?: string | null;
  channel: "web" | "telegram";
  telegramUser?: string | null;
  promoCode?: string | null;
  discount?: number | null;
};

export function feedbackMessage(f: FeedbackForMessage): string {
  const plate = f.plate ? (({ region, rest }) => `${region} ${rest}`)(splitPlate(f.plate)) : null;
  const rows: [string, string | null | undefined][] = [
    ["Имя", f.name],
    ["Телефон", formatPhoneUz(f.phone)],
    ["Авто", f.car],
    ["Госномер", plate],
    ["Услуга", f.service ?? "Диагностика"],
    ["Комментарий", f.message],
    ["Скидка из игры", f.discount ? `${f.discount}% · ${f.promoCode}` : null],
    ["Источник", f.channel === "telegram" ? `Mini App ${f.telegramUser ?? ""}`.trim() : "Сайт"],
  ];
  return [
    `<b>Новая заявка №${f.id}</b>`,
    ...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${escapeHtml(String(v))}`),
  ].join("\n");
}

export function telegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN);
}

export async function callTelegram<T = unknown>(method: string, payload: unknown): Promise<T> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN не задан");
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });
  const data = (await res.json()) as { ok: boolean; result?: T; description?: string };
  if (!data.ok) throw new Error(`Telegram ${method}: ${data.description ?? res.status}`);
  return data.result as T;
}

export async function sendMessage(chatId: string | number, text: string, extra: object = {}) {
  return callTelegram("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...extra,
  });
}

/** Sends a new request to the admin chat. Returns false when the bot is not configured or fails. */
export async function notifyFeedback(f: FeedbackForMessage): Promise<boolean> {
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!telegramConfigured() || !chatId) return false;
  try {
    await sendMessage(chatId, feedbackMessage(f));
    return true;
  } catch (e) {
    console.error("notifyFeedback:", e instanceof Error ? e.message : e);
    return false;
  }
}
