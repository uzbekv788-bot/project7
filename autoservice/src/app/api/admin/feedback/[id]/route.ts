import { z } from "zod";
import { deleteFeedback, updateFeedbackStatus } from "@/lib/db/repo";
import { fail, handle, json, parseBody, parseId } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };
const Body = z.object({ status: z.enum(["new", "in_progress", "done"]) });

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const item = await updateFeedbackStatus(
    parseId((await params).id),
    (await parseBody(req, Body)).status,
  );
  return item ? json({ item }) : fail("Заявка не найдена", 404);
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) =>
  (await deleteFeedback(parseId((await params).id)))
    ? json({ ok: true })
    : fail("Заявка не найдена", 404),
);
