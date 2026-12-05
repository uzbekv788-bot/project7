import "server-only";
import { generate, type ChatTurn } from "@/lib/ai/providers";
import { buildSystemPrompt, isSmallTalk, parseAgentReply } from "./prompt";
import {
  bumpQaHits,
  createQa,
  findSimilarQa,
  getSettings,
  listPublishedQa,
  listServices,
} from "@/lib/db/repo";

export type AssistantAnswer = {
  content: string;
  source: "base" | "ai" | "fallback";
  qaId: number | null;
};

export function shouldStore(question: string, reusable: boolean): boolean {
  if (isSmallTalk(question)) return false;
  const words = question.trim().split(/\s+/).length;
  return reusable || words >= 4;
}

export function matchThreshold(): number {
  const v = Number(process.env.QA_MATCH_THRESHOLD);
  return Number.isFinite(v) && v > 0 && v <= 1 ? v : 0.55;
}

/**
 * 1. Look for a stored answer (admin answers first).
 * 2. Otherwise ask the AI agent with prices, contacts and the stored answers as context.
 * 3. Save the new question and answer to the base so the next client gets it instantly.
 */
export async function answerQuestion(
  question: string,
  history: ChatTurn[] = [],
): Promise<AssistantAnswer> {
  const matches = await findSimilarQa(question, 5);
  const best = matches[0];
  if (best && best.score >= matchThreshold()) {
    await bumpQaHits(best.id);
    return { content: best.answer, source: "base", qaId: best.id };
  }

  const settings = await getSettings();

  if (process.env.AI_MOCK === "1") {
    const content = `Тестовый ответ ассистента на вопрос «${question.slice(0, 120)}». Точную цену мастер назовёт после диагностики, запишитесь по телефону ${settings.contacts.phone}.`;
    const saved = !shouldStore(question, true)
      ? null
      : await createQa({ question, answer: content, source: "ai" });
    return { content, source: "ai", qaId: saved?.id ?? null };
  }

  const [services, knowledge] = await Promise.all([listServices(true), listPublishedQa(40)]);
  const system = buildSystemPrompt(settings, services, knowledge);
  const turns: ChatTurn[] = [...history.slice(-6), { role: "user", content: question }];
  const result = await generate({ system, turns, json: true });

  if (!result) {
    return {
      content: `Сейчас не получается ответить автоматически. Позвоните нам ${settings.contacts.phone} или оставьте заявку, мастер перезвонит в течение 15 минут в рабочее время.`,
      source: "fallback",
      qaId: null,
    };
  }

  const reply = parseAgentReply(result.text);
  let qaId: number | null = null;
  // every real question goes to the base; the model's flag only filters chit-chat it recognised
  if (shouldStore(question, reply.reusable)) {
    const saved = await createQa({
      question: reply.question ?? question,
      answer: reply.answer,
      source: "ai",
    });
    qaId = saved.id;
  }
  return { content: reply.answer, source: "ai", qaId };
}
