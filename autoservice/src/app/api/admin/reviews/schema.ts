import { z } from "zod";

export const ReviewBody = z.object({
  author: z.string().trim().min(2, "Укажите имя").max(80),
  car: z.string().trim().max(80).default(""),
  text: z.string().trim().min(5, "Текст слишком короткий").max(1000),
  rating: z.number().int().min(1).max(5).default(5),
  isPublished: z.boolean().default(true),
});
