import { deleteReview, updateReview } from "@/lib/db/repo";
import { fail, handle, json, parseBody, parseId } from "@/lib/http";
import { ReviewBody } from "../schema";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handle(async (req: Request, { params }: Ctx) => {
  const item = await updateReview(parseId((await params).id), await parseBody(req, ReviewBody));
  return item ? json({ item }) : fail("Отзыв не найден", 404);
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) =>
  (await deleteReview(parseId((await params).id)))
    ? json({ ok: true })
    : fail("Отзыв не найден", 404),
);
