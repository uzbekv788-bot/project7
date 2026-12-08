import { z } from "zod";
import { deleteMessage, updateMessageContent } from "@/lib/db/repo";
import { fail, handle, json, parseBody, parseId } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };
const Body = z.object({ content: z.string().trim().min(1, "Сообщение пустое").max(2000) });

export const PUT = handle(async (req: Request, { params }: Ctx) => {
  const item = await updateMessageContent(
    parseId((await params).id),
    (await parseBody(req, Body)).content,
  );
  return item ? json({ item }) : fail("Сообщение не найдено", 404);
});

/** Admin removes exactly one message; the reply to it stays for context */
export const DELETE = handle(async (_req: Request, { params }: Ctx) =>
  (await deleteMessage(parseId((await params).id)))
    ? json({ ok: true })
    : fail("Сообщение не найдено", 404),
);
