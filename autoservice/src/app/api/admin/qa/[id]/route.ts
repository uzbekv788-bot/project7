import { z } from "zod";
import { deleteQa, updateQa } from "@/lib/db/repo";
import { fail, handle, json, parseBody, parseId } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

const Body = z.object({
  question: z.string().trim().min(3, "Вопрос слишком короткий").max(300).optional(),
  answer: z.string().trim().min(2, "Ответ слишком короткий").max(2000).optional(),
  isPublished: z.boolean().optional(),
  source: z.enum(["admin", "ai"]).optional(),
});

export const PUT = handle(async (req: Request, { params }: Ctx) => {
  const item = await updateQa(parseId((await params).id), await parseBody(req, Body));
  return item ? json({ item }) : fail("Запись не найдена", 404);
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) =>
  (await deleteQa(parseId((await params).id)))
    ? json({ ok: true })
    : fail("Запись не найдена", 404),
);
