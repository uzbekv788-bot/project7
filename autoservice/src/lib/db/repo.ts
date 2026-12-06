import "server-only";
import { and, asc, count, desc, eq, gte, inArray, or, sql } from "drizzle-orm";
import { getDb } from "./client";
import { rowsOf } from "./factory";
import * as t from "./schema";
import { defaultSettings } from "@/lib/content/defaults";
import type { Review, Service, SiteSettings } from "@/lib/content/types";
import type {
  AdminMessage,
  ChatSessionRow,
  Feedback,
  FeedbackStatus,
  QaEntry,
  Stats,
} from "@/lib/admin-types";
import { normalizeQuestion } from "@/lib/assistant/normalize";

const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);

/* ---------------- settings ---------------- */

/** Deep-merges stored settings over defaults so new fields always exist */
function mergeSettings(stored: unknown): SiteSettings {
  const s = (stored ?? {}) as Partial<SiteSettings>;
  return {
    ...defaultSettings,
    ...s,
    hero: { ...defaultSettings.hero, ...(s.hero ?? {}) },
    workOrder: { ...defaultSettings.workOrder, ...(s.workOrder ?? {}) },
    about: { ...defaultSettings.about, ...(s.about ?? {}) },
    contacts: { ...defaultSettings.contacts, ...(s.contacts ?? {}) },
    assistant: { ...defaultSettings.assistant, ...(s.assistant ?? {}) },
  };
}

export async function getSettings(): Promise<SiteSettings> {
  const [row] = await getDb().select().from(t.siteSettings).where(eq(t.siteSettings.key, "site"));
  return mergeSettings(row?.value);
}

export async function saveSettings(value: SiteSettings): Promise<SiteSettings> {
  await getDb()
    .insert(t.siteSettings)
    .values({ key: "site", value })
    .onConflictDoUpdate({ target: t.siteSettings.key, set: { value, updatedAt: new Date() } });
  return mergeSettings(value);
}

/* ---------------- services ---------------- */

type ServiceRow = typeof t.services.$inferSelect;
const toService = (r: ServiceRow): Service => ({
  id: r.id,
  category: r.category,
  title: r.title,
  description: r.description,
  priceFrom: r.priceFrom,
  priceTo: r.priceTo,
  isFrom: r.isFrom,
  duration: r.duration,
  sort: r.sort,
  isActive: r.isActive,
});

export async function listServices(onlyActive = false): Promise<Service[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(t.services)
    .where(onlyActive ? eq(t.services.isActive, true) : undefined)
    .orderBy(asc(t.services.sort), asc(t.services.id));
  return rows.map(toService);
}

export type ServiceInput = Omit<Service, "id">;

export async function createService(input: ServiceInput): Promise<Service> {
  const [row] = await getDb().insert(t.services).values(input).returning();
  return toService(row);
}

export async function updateService(id: number, input: ServiceInput): Promise<Service | null> {
  const [row] = await getDb()
    .update(t.services)
    .set(input)
    .where(eq(t.services.id, id))
    .returning();
  return row ? toService(row) : null;
}

export async function deleteService(id: number): Promise<boolean> {
  const rows = await getDb().delete(t.services).where(eq(t.services.id, id)).returning();
  return rows.length > 0;
}

/* ---------------- reviews ---------------- */

type ReviewRow = typeof t.reviews.$inferSelect;
const toReview = (r: ReviewRow): Review => ({
  id: r.id,
  author: r.author,
  car: r.car,
  text: r.text,
  rating: r.rating,
  isPublished: r.isPublished,
  createdAt: iso(r.createdAt)!,
});

export async function listReviews(onlyPublished = false): Promise<Review[]> {
  const rows = await getDb()
    .select()
    .from(t.reviews)
    .where(onlyPublished ? eq(t.reviews.isPublished, true) : undefined)
    .orderBy(desc(t.reviews.createdAt), desc(t.reviews.id));
  return rows.map(toReview);
}

export type ReviewInput = Omit<Review, "id" | "createdAt">;

export async function createReview(input: ReviewInput): Promise<Review> {
  const [row] = await getDb().insert(t.reviews).values(input).returning();
  return toReview(row);
}

export async function updateReview(id: number, input: ReviewInput): Promise<Review | null> {
  const [row] = await getDb().update(t.reviews).set(input).where(eq(t.reviews.id, id)).returning();
  return row ? toReview(row) : null;
}

export async function deleteReview(id: number): Promise<boolean> {
  const rows = await getDb().delete(t.reviews).where(eq(t.reviews.id, id)).returning();
  return rows.length > 0;
}

/* ---------------- QA base ---------------- */

type QaRow = typeof t.qaEntries.$inferSelect;
const toQa = (r: QaRow): QaEntry => ({
  id: r.id,
  question: r.question,
  answer: r.answer,
  source: r.source,
  isPublished: r.isPublished,
  hits: r.hits,
  createdAt: iso(r.createdAt)!,
  updatedAt: iso(r.updatedAt)!,
});

export async function listQa(): Promise<QaEntry[]> {
  const rows = await getDb()
    .select()
    .from(t.qaEntries)
    .orderBy(desc(t.qaEntries.updatedAt), desc(t.qaEntries.id));
  return rows.map(toQa);
}

export async function listPublishedQa(limit = 40): Promise<QaEntry[]> {
  const rows = await getDb()
    .select()
    .from(t.qaEntries)
    .where(eq(t.qaEntries.isPublished, true))
    .orderBy(sql`${t.qaEntries.source} = 'admin' desc`, desc(t.qaEntries.hits))
    .limit(limit);
  return rows.map(toQa);
}

export type QaMatch = QaEntry & { score: number };

/** Trigram search over published answers. Admin answers win ties. */
export async function findSimilarQa(question: string, limit = 5): Promise<QaMatch[]> {
  const q = normalizeQuestion(question);
  if (!q) return [];
  const norm = sql`translate(lower(${t.qaEntries.question}), 'ё', 'е')`;
  const score = sql<number>`greatest(similarity(${norm}, ${q}), word_similarity(${q}, ${norm}), word_similarity(${norm}, ${q}) * 0.95)`;
  const res = await getDb().execute(sql`
    select id, question, answer, source, is_published, hits, created_at, updated_at, ${score} as score
    from ${t.qaEntries}
    where ${t.qaEntries.isPublished} = true
    order by score desc, (${t.qaEntries.source} = 'admin') desc, ${t.qaEntries.hits} desc
    limit ${limit}
  `);
  return rowsOf<{
    id: number;
    question: string;
    answer: string;
    source: "admin" | "ai";
    is_published: boolean;
    hits: number;
    created_at: string;
    updated_at: string;
    score: number | string;
  }>(res).map((r) => ({
    id: r.id,
    question: r.question,
    answer: r.answer,
    source: r.source,
    isPublished: r.is_published,
    hits: r.hits,
    createdAt: iso(r.created_at)!,
    updatedAt: iso(r.updated_at)!,
    score: Number(r.score),
  }));
}

export async function bumpQaHits(id: number): Promise<void> {
  await getDb()
    .update(t.qaEntries)
    .set({ hits: sql`${t.qaEntries.hits} + 1` })
    .where(eq(t.qaEntries.id, id));
}

export type QaInput = {
  question: string;
  answer: string;
  isPublished?: boolean;
  source?: "admin" | "ai";
};

export async function createQa(input: QaInput): Promise<QaEntry> {
  const [row] = await getDb()
    .insert(t.qaEntries)
    .values({
      question: input.question,
      answer: input.answer,
      isPublished: input.isPublished ?? true,
      source: input.source ?? "admin",
    })
    .returning();
  return toQa(row);
}

export async function updateQa(id: number, input: Partial<QaInput>): Promise<QaEntry | null> {
  const [row] = await getDb()
    .update(t.qaEntries)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(t.qaEntries.id, id))
    .returning();
  return row ? toQa(row) : null;
}

export async function deleteQa(id: number): Promise<boolean> {
  const rows = await getDb().delete(t.qaEntries).where(eq(t.qaEntries.id, id)).returning();
  return rows.length > 0;
}

/* ---------------- chat ---------------- */

type MsgRow = typeof t.chatMessages.$inferSelect;
export const toMessage = (r: MsgRow): AdminMessage => ({
  id: r.id,
  sessionId: r.sessionId,
  role: r.role,
  content: r.content,
  source: r.source,
  replyTo: r.replyTo,
  editedAt: iso(r.editedAt),
  createdAt: iso(r.createdAt)!,
});

export async function getSession(id: string) {
  const [row] = await getDb().select().from(t.chatSessions).where(eq(t.chatSessions.id, id));
  return row ?? null;
}

export async function createSession(channel: "web" | "telegram" = "web", telegramChatId?: string) {
  const [row] = await getDb()
    .insert(t.chatSessions)
    .values({ channel, telegramChatId: telegramChatId ?? null })
    .returning();
  return row;
}

export async function getOrCreateTelegramSession(chatId: string) {
  const db = getDb();
  const [found] = await db
    .select()
    .from(t.chatSessions)
    .where(eq(t.chatSessions.telegramChatId, chatId));
  if (found) return found;
  const [row] = await db
    .insert(t.chatSessions)
    .values({ channel: "telegram", telegramChatId: chatId })
    .onConflictDoNothing()
    .returning();
  if (row) return row;
  const [again] = await db
    .select()
    .from(t.chatSessions)
    .where(eq(t.chatSessions.telegramChatId, chatId));
  return again;
}

export async function listMessages(sessionId: string): Promise<AdminMessage[]> {
  const rows = await getDb()
    .select()
    .from(t.chatMessages)
    .where(eq(t.chatMessages.sessionId, sessionId))
    // an assistant reply always sits right after the message it answers, even after an edit
    .orderBy(
      sql`coalesce(${t.chatMessages.replyTo}, ${t.chatMessages.id})`,
      asc(t.chatMessages.id),
    );
  return rows.map(toMessage);
}

export async function getMessage(id: number): Promise<AdminMessage | null> {
  const [row] = await getDb().select().from(t.chatMessages).where(eq(t.chatMessages.id, id));
  return row ? toMessage(row) : null;
}

export async function addMessage(input: {
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  source?: "base" | "ai" | "fallback" | null;
  qaId?: number | null;
  replyTo?: number | null;
}): Promise<AdminMessage> {
  const db = getDb();
  const [row] = await db
    .insert(t.chatMessages)
    .values({
      sessionId: input.sessionId,
      role: input.role,
      content: input.content,
      source: input.source ?? null,
      qaId: input.qaId ?? null,
      replyTo: input.replyTo ?? null,
    })
    .returning();
  await db
    .update(t.chatSessions)
    .set({ lastMessageAt: new Date() })
    .where(eq(t.chatSessions.id, input.sessionId));
  return toMessage(row);
}

export async function updateMessageContent(
  id: number,
  content: string,
): Promise<AdminMessage | null> {
  const [row] = await getDb()
    .update(t.chatMessages)
    .set({ content, editedAt: new Date() })
    .where(eq(t.chatMessages.id, id))
    .returning();
  return row ? toMessage(row) : null;
}

/** Deletes a message and, for a user message, the assistant reply to it */
export async function deleteMessageWithReplies(id: number): Promise<number[]> {
  const rows = await getDb()
    .delete(t.chatMessages)
    .where(or(eq(t.chatMessages.id, id), eq(t.chatMessages.replyTo, id)))
    .returning({ id: t.chatMessages.id });
  return rows.map((r) => r.id);
}

export async function deleteMessage(id: number): Promise<boolean> {
  const rows = await getDb().delete(t.chatMessages).where(eq(t.chatMessages.id, id)).returning();
  return rows.length > 0;
}

export async function deleteReplies(id: number): Promise<void> {
  await getDb().delete(t.chatMessages).where(eq(t.chatMessages.replyTo, id));
}

export async function deleteSession(id: string): Promise<boolean> {
  const rows = await getDb().delete(t.chatSessions).where(eq(t.chatSessions.id, id)).returning();
  return rows.length > 0;
}

export async function clearSessionMessages(id: string): Promise<void> {
  await getDb().delete(t.chatMessages).where(eq(t.chatMessages.sessionId, id));
}

export async function listSessions(limit = 100): Promise<ChatSessionRow[]> {
  const res = await getDb().execute(sql`
    select s.id, s.channel, s.created_at, s.last_message_at,
      (select count(*)::int from chat_messages m where m.session_id = s.id) as message_count,
      (select content from chat_messages m where m.session_id = s.id and m.role = 'user'
        order by m.id desc limit 1) as preview
    from chat_sessions s
    where exists (select 1 from chat_messages m where m.session_id = s.id)
    order by s.last_message_at desc
    limit ${limit}
  `);
  return rowsOf<{
    id: string;
    channel: "web" | "telegram";
    created_at: string;
    last_message_at: string;
    message_count: number;
    preview: string | null;
  }>(res).map((r) => ({
    id: r.id,
    channel: r.channel,
    createdAt: iso(r.created_at)!,
    lastMessageAt: iso(r.last_message_at)!,
    messageCount: Number(r.message_count),
    preview: r.preview,
  }));
}

/* ---------------- feedback ---------------- */

type FeedbackRow = typeof t.feedback.$inferSelect;
const toFeedback = (r: FeedbackRow): Feedback => ({
  id: r.id,
  name: r.name,
  phone: r.phone,
  car: r.car,
  plate: r.plate,
  service: r.service,
  message: r.message,
  channel: r.channel,
  status: r.status,
  telegramSent: r.telegramSent,
  promoCode: r.promoCode,
  discount: r.discount,
  createdAt: iso(r.createdAt)!,
});

export type FeedbackInput = {
  name: string;
  phone: string;
  car?: string | null;
  plate?: string | null;
  service?: string | null;
  message?: string | null;
  channel: "web" | "telegram";
  telegramUser?: string | null;
  promoCode?: string | null;
  discount?: number | null;
};

export async function createFeedback(input: FeedbackInput): Promise<Feedback> {
  const [row] = await getDb().insert(t.feedback).values(input).returning();
  return toFeedback(row);
}

export async function markFeedbackSent(id: number): Promise<void> {
  await getDb().update(t.feedback).set({ telegramSent: true }).where(eq(t.feedback.id, id));
}

export async function listFeedback(): Promise<Feedback[]> {
  const rows = await getDb()
    .select()
    .from(t.feedback)
    .orderBy(desc(t.feedback.createdAt), desc(t.feedback.id));
  return rows.map(toFeedback);
}

export async function updateFeedbackStatus(
  id: number,
  status: FeedbackStatus,
): Promise<Feedback | null> {
  const [row] = await getDb()
    .update(t.feedback)
    .set({ status })
    .where(eq(t.feedback.id, id))
    .returning();
  return row ? toFeedback(row) : null;
}

export async function deleteFeedback(id: number): Promise<boolean> {
  const rows = await getDb().delete(t.feedback).where(eq(t.feedback.id, id)).returning();
  return rows.length > 0;
}

/* ---------------- stats ---------------- */

export async function getStats(): Promise<Stats> {
  const db = getDb();
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const [[fbNew], [fbTotal], [qToday], [base], [ai], [qaTotal], [qaAi], [sessions]] =
    await Promise.all([
      db.select({ n: count() }).from(t.feedback).where(eq(t.feedback.status, "new")),
      db.select({ n: count() }).from(t.feedback),
      db
        .select({ n: count() })
        .from(t.chatMessages)
        .where(and(eq(t.chatMessages.role, "user"), gte(t.chatMessages.createdAt, since))),
      db.select({ n: count() }).from(t.chatMessages).where(eq(t.chatMessages.source, "base")),
      db.select({ n: count() }).from(t.chatMessages).where(eq(t.chatMessages.source, "ai")),
      db.select({ n: count() }).from(t.qaEntries),
      db.select({ n: count() }).from(t.qaEntries).where(eq(t.qaEntries.source, "ai")),
      db.select({ n: count() }).from(t.chatSessions),
    ]);
  const latestFeedback = (
    await db.select().from(t.feedback).orderBy(desc(t.feedback.createdAt)).limit(6)
  ).map(toFeedback);
  const latestQuestions = (
    await db
      .select({
        id: t.chatMessages.id,
        content: t.chatMessages.content,
        source: t.chatMessages.source,
        createdAt: t.chatMessages.createdAt,
      })
      .from(t.chatMessages)
      .where(inArray(t.chatMessages.role, ["user"]))
      .orderBy(desc(t.chatMessages.id))
      .limit(6)
  ).map((r) => ({ ...r, createdAt: iso(r.createdAt)! }));
  return {
    feedbackNew: fbNew.n,
    feedbackTotal: fbTotal.n,
    questionsToday: qToday.n,
    answeredFromBase: base.n,
    answeredByAi: ai.n,
    qaTotal: qaTotal.n,
    qaAi: qaAi.n,
    sessions: sessions.n,
    latestFeedback,
    latestQuestions,
  };
}

/* ---------------- promo codes (gift game) ---------------- */

export async function createPromo(input: {
  code: string;
  discount: number;
  score: number;
}): Promise<{ code: string; discount: number }> {
  const [row] = await getDb().insert(t.promos).values(input).returning();
  return { code: row.code, discount: row.discount };
}

export async function findPromo(code: string): Promise<{ code: string; discount: number } | null> {
  const [row] = await getDb().select().from(t.promos).where(eq(t.promos.code, code)).limit(1);
  return row ? { code: row.code, discount: row.discount } : null;
}
