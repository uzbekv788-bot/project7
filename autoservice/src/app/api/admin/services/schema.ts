import { z } from "zod";

export const ServiceBody = z.object({
  category: z.string().trim().min(1).max(40),
  title: z.string().trim().min(2, "Укажите название").max(120),
  description: z.string().trim().max(300).default(""),
  priceFrom: z.number().int().min(0, "Цена не может быть отрицательной").max(1e10),
  priceTo: z.number().int().min(0).max(1e10).nullable().default(null),
  isFrom: z.boolean().default(true),
  duration: z.string().trim().max(30).default(""),
  sort: z.number().int().min(0).max(100000).default(100),
  isActive: z.boolean().default(true),
});
