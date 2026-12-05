import "server-only";
import { answerQuestion } from "@/lib/assistant/agent";
import { addMessage, listMessages } from "@/lib/db/repo";
import type { AdminMessage } from "@/lib/admin-types";

export const toPublic = (m: AdminMessage) => ({
  id: m.id,
  role: m.role,
  content: m.content,
  source: m.source,
  replyTo: m.replyTo,
  editedAt: m.editedAt,
  createdAt: m.createdAt,
});

/** History before a given message, in the shape the AI expects */
export async function historyBefore(sessionId: string, beforeId?: number) {
  const all = await listMessages(sessionId);
  const idx = beforeId ? all.findIndex((m) => m.id === beforeId) : all.length;
  return all
    .slice(0, idx === -1 ? all.length : idx)
    .map((m) => ({ role: m.role, content: m.content }));
}

/** Answers a stored user message and stores the reply */
export async function replyTo(sessionId: string, user: AdminMessage) {
  const history = await historyBefore(sessionId, user.id);
  const answer = await answerQuestion(user.content, history);
  return addMessage({
    sessionId,
    role: "assistant",
    content: answer.content,
    source: answer.source,
    qaId: answer.qaId,
    replyTo: user.id,
  });
}
