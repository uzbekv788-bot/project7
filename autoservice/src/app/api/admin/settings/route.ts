import { z } from "zod";
import { getSettings, saveSettings } from "@/lib/db/repo";
import { handle, json, parseBody } from "@/lib/http";
import type { SiteSettings } from "@/lib/content/types";

export const dynamic = "force-dynamic";

const str = (max = 400) => z.string().trim().max(max);
const Settings = z.object({
  brand: str(60).min(1),
  hero: z.object({
    title: str(160).min(3, "Заголовок слишком короткий"),
    subtitle: str(400),
    primaryCta: str(40).min(1),
    secondaryCta: str(40).min(1),
  }),
  workOrder: z.object({
    number: str(12),
    plate: str(10),
    car: str(80),
    mileage: str(30),
    lines: z
      .array(z.object({ title: str(80).min(1), price: z.number().int().min(0).max(1e10) }))
      .min(1, "Добавьте хотя бы одну работу")
      .max(6),
  }),
  about: z.object({
    title: str(120),
    text: str(800),
    facts: z.array(z.object({ value: str(20), label: str(60) })).max(4),
  }),
  contacts: z.object({
    address: str(160),
    landmark: str(200),
    phone: str(30),
    phoneSecondary: str(30),
    telegram: str(64),
    hours: str(120),
    mapUrl: z.union([z.literal(""), z.string().url("Неверная ссылка на карту").max(500)]),
  }),
  assistant: z.object({
    greeting: str(500).min(1),
    suggestions: z.array(z.string()).transform((a) =>
      a
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6),
    ),
  }),
});

export const GET = handle(async () => json({ settings: await getSettings() }));

export const PUT = handle(async (req: Request) => {
  const body = (await parseBody(req, Settings)) as SiteSettings;
  return json({ settings: await saveSettings(body) });
});
