import { deleteSession, listMessages } from "@/lib/db/repo";
import { fail, handle, HttpError, json } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function sessionId(params: Ctx["params"]) {
  const { id } = await params;
  if (!UUID_RE.test(id)) throw new HttpError("Неверный id диалога", 400);
  return id;
}

export const GET = handle(async (_req: Request, { params }: Ctx) =>
  json({ messages: await listMessages(await sessionId(params)) }),
);

export const DELETE = handle(async (_req: Request, { params }: Ctx) =>
  (await deleteSession(await sessionId(params)))
    ? json({ ok: true })
    : fail("Диалог не найден", 404),
);
