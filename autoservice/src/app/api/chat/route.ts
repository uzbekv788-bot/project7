import { z } from "zod";
import { addMessage, clearSessionMessages, listMessages } from "@/lib/db/repo";
import { currentSessionId, ensureSession } from "@/lib/chat-session";
import { replyTo, toPublic } from "@/lib/chat-service";
import { clientIp, fail, handle, json, parseBody, rateLimit } from "@/lib/http";

export const dynamic = "force-dynamic";

const Body = z.object({
  message: z.string().trim().min(1, "Напишите вопрос").max(1000, "Вопрос длиннее 1000 символов"),
});

export const GET = handle(async () => {
  const sessionId = await currentSessionId();
  if (!sessionId) return json({ messages: [] });
  return json({ messages: (await listMessages(sessionId)).map(toPublic) });
});

export const POST = handle(async (req: Request) => {
  if (!rateLimit(`chat:${clientIp(req)}`, 20, 60_000)) {
    return fail("Слишком много вопросов подряд. Подождите минуту", 429);
  }
  const { message } = await parseBody(req, Body);
  const channel = req.headers.get("x-telegram-init-data") ? "telegram" : "web";
  const sessionId = await ensureSession(channel);
  const user = await addMessage({ sessionId, role: "user", content: message });
  const assistant = await replyTo(sessionId, user);
  return json({ user: toPublic(user), assistant: toPublic(assistant) });
});

/** Starts a new conversation: removes this visitor's messages */
export const DELETE = handle(async () => {
  const sessionId = await currentSessionId();
  if (sessionId) await clearSessionMessages(sessionId);
  return json({ ok: true });
});
