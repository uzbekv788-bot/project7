import { z } from "zod";
import {
  deleteMessageWithReplies,
  deleteReplies,
  getMessage,
  updateMessageContent,
} from "@/lib/db/repo";
import { currentSessionId } from "@/lib/chat-session";
import { replyTo, toPublic } from "@/lib/chat-service";
import { clientIp, fail, handle, HttpError, json, parseBody, parseId, rateLimit } from "@/lib/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const Body = z.object({
  content: z.string().trim().min(1, "Сообщение не может быть пустым").max(1000),
});

/** Only the author of a user message may change it */
async function ownMessage(idParam: string) {
  const id = parseId(idParam);
  const sessionId = await currentSessionId();
  const msg = await getMessage(id);
  if (!sessionId || !msg || msg.sessionId !== sessionId)
    throw new HttpError("Сообщение не найдено", 404);
  if (msg.role !== "user") throw new HttpError("Можно менять только свои сообщения", 403);
  return { msg, sessionId };
}

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  if (!rateLimit(`chat:${clientIp(req)}`, 20, 60_000)) {
    return fail("Слишком много запросов. Подождите минуту", 429);
  }
  const { msg, sessionId } = await ownMessage((await params).id);
  const { content } = await parseBody(req, Body);
  const user = await updateMessageContent(msg.id, content);
  if (!user) throw new HttpError("Сообщение не найдено", 404);
  await deleteReplies(msg.id);
  const assistant = await replyTo(sessionId, user);
  return json({ user: toPublic(user), assistant: toPublic(assistant) });
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const { msg } = await ownMessage((await params).id);
  return json({ deletedIds: await deleteMessageWithReplies(msg.id) });
});
