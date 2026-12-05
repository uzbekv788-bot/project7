import { deleteService, updateService } from "@/lib/db/repo";
import { fail, handle, json, parseBody, parseId } from "@/lib/http";
import { ServiceBody } from "../schema";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handle(async (req: Request, { params }: Ctx) => {
  const item = await updateService(parseId((await params).id), await parseBody(req, ServiceBody));
  return item ? json({ item }) : fail("Услуга не найдена", 404);
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) =>
  (await deleteService(parseId((await params).id)))
    ? json({ ok: true })
    : fail("Услуга не найдена", 404),
);
