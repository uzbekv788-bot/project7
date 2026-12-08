import { z } from "zod";
import { createFeedback, findPromo, markFeedbackSent } from "@/lib/db/repo";
import { normalizePromo } from "@/lib/game/promo";
import { formatPhoneUz, isValidUzPhone } from "@/lib/format";
import { clientIp, fail, handle, json, parseBody, rateLimit } from "@/lib/http";
import { notifyFeedback, telegramUserLabel, verifyInitData } from "@/lib/telegram";

export const dynamic = "force-dynamic";

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

const Body = z.object({
  name: z.string().trim().min(2, "Введите имя").max(80),
  phone: z.string().refine(isValidUzPhone, "Номер в формате +998 90 123-45-67"),
  car: optional(80),
  plate: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^\d{2}[A-Z]\d{3}[A-Z]{2}$|^\d{5}[A-Z]{3}$/, "Неверный госномер")
    .optional()
    .transform((v) => v ?? null),
  service: optional(120),
  message: optional(1000),
  channel: z.enum(["web", "telegram"]).default("web"),
  initData: z.string().max(4096).optional(),
  promoCode: z.string().max(32).optional(),
});

export const POST = handle(async (req: Request) => {
  if (!rateLimit(`feedback:${clientIp(req)}`, 5, 10 * 60_000)) {
    return fail("Слишком много заявок подряд. Позвоните нам или попробуйте позже", 429);
  }
  const body = await parseBody(req, Body);

  let telegramUser: string | null = null;
  if (body.channel === "telegram" && body.initData) {
    const check = verifyInitData(body.initData, process.env.TELEGRAM_BOT_TOKEN ?? "");
    if (check.ok) telegramUser = telegramUserLabel(check.user);
  }

  let promo: { code: string; discount: number } | null = null;
  if (body.promoCode) {
    promo = await findPromo(normalizePromo(body.promoCode));
    if (!promo) return fail("Промокод не найден", 422);
  }

  const item = await createFeedback({
    name: body.name,
    phone: formatPhoneUz(body.phone),
    car: body.car,
    plate: body.plate,
    service: body.service,
    message: body.message,
    channel: body.channel,
    telegramUser,
    promoCode: promo?.code ?? null,
    discount: promo?.discount ?? null,
  });

  const sent = await notifyFeedback({ ...item, telegramUser });
  if (sent) await markFeedbackSent(item.id);

  return json({ ok: true, id: item.id, telegramSent: sent }, 201);
});
