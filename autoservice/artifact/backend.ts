/**
 * In-page backend for the chat artifact build.
 * Serves the same /api/* contract as the Next.js routes, so the real components run unchanged.
 * Storage: the artifact's shared db when the viewer grants it, localStorage otherwise.
 * AI: Claude through the artifact `sample` capability instead of Gemini / Groq.
 */
import { defaultReviews, defaultServices, defaultSettings } from "@/lib/content/defaults";
import { qaSeed } from "@/lib/content/qa-seed";
import type { Review, Service, SiteSettings } from "@/lib/content/types";
import type { AdminMessage, ChatSessionRow, Feedback, QaEntry, Stats } from "@/lib/admin-types";
import { buildSystemPrompt, parseAgentReply, shouldStore } from "@/lib/assistant/prompt";
import { normalizeQuestion } from "@/lib/assistant/normalize";
import { formatPhoneUz, isValidUzPhone } from "@/lib/format";
import { judgeRun, makePromoCode, normalizePromo } from "@/lib/game/promo";

type Session = {
  id: string;
  channel: "web" | "telegram";
  createdAt: string;
  lastMessageAt: string;
};
type Msg = AdminMessage & { qaId: number | null };
type Promo = { code: string; discount: number; score: number; createdAt: string };
type Tables = {
  settings: SiteSettings;
  services: Service[];
  reviews: Review[];
  qa: QaEntry[];
  feedback: Feedback[];
  promos: Promo[];
  sessions: Session[];
  messages: Msg[];
};
type Name = keyof Tables;

const now = () => new Date().toISOString();
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const MAX_MESSAGES = 800;

function defaults<N extends Name>(name: N): Tables[N] {
  const t = "2026-11-01T09:00:00.000Z";
  const map: Tables = {
    settings: defaultSettings,
    services: defaultServices,
    reviews: defaultReviews,
    qa: qaSeed.map((q, i) => ({
      id: i + 1,
      question: q.question,
      answer: q.answer,
      source: "admin",
      isPublished: true,
      hits: 0,
      createdAt: t,
      updatedAt: t,
    })),
    feedback: [],
    promos: [],
    sessions: [],
    messages: [],
  };
  return clone(map[name]);
}

/* ---------------- capabilities ---------------- */

type DocSnap = { exists: boolean; data(): Record<string, unknown> | undefined };
type Db = {
  doc(p: string): { get(): Promise<DocSnap>; set(d: Record<string, unknown>): Promise<void> };
};
type Sample = (
  input: string,
  opts?: { modelTier?: string; cache?: boolean },
) => Promise<{ text: string }>;
type ClaudeGlobal = { use(name: string): Promise<unknown> };

async function claudeGlobal(): Promise<ClaudeGlobal | null> {
  for (let i = 0; i < 30; i++) {
    const c = (window as unknown as { claude?: ClaudeGlobal }).claude;
    if (c?.use) return c;
    await new Promise((r) => setTimeout(r, 100));
  }
  return null;
}

const caps: Record<string, Promise<unknown>> = {};
function cap<T>(name: string): Promise<T | null> {
  caps[name] ??= claudeGlobal()
    .then((c) => (c ? c.use(name) : null))
    .catch(() => null);
  return caps[name] as Promise<T | null>;
}

export const storageMode = async () => ((await cap<Db>("db")) ? "db" : "local");

/* ---------------- storage ---------------- */

const cache = new Map<Name, { at: number; value: unknown }>();
let dbBroken = false;

async function load<N extends Name>(name: N, fresh = false): Promise<Tables[N]> {
  const hit = cache.get(name);
  if (!fresh && hit && Date.now() - hit.at < 1500) return clone(hit.value as Tables[N]);
  let value: Tables[N] | undefined;
  const db = dbBroken ? null : await cap<Db>("db");
  if (db) {
    try {
      const snap = await db.doc(`usta/${name}`).get();
      if (snap.exists) value = snap.data()?.value as Tables[N];
    } catch {
      dbBroken = true;
    }
  }
  if (value === undefined && (!db || dbBroken)) {
    try {
      const raw = localStorage.getItem(`usta:${name}`);
      if (raw) value = JSON.parse(raw) as Tables[N];
    } catch {
      // storage unavailable
    }
  }
  value ??= defaults(name);
  cache.set(name, { at: Date.now(), value });
  return clone(value);
}

async function save<N extends Name>(name: N, value: Tables[N]) {
  cache.set(name, { at: Date.now(), value: clone(value) });
  const db = dbBroken ? null : await cap<Db>("db");
  if (db) {
    try {
      await db.doc(`usta/${name}`).set({ value: value as unknown as Record<string, unknown> });
      return;
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "quota_exceeded") throw new HttpError("Хранилище переполнено", 507);
      dbBroken = true;
    }
  }
  try {
    localStorage.setItem(`usta:${name}`, JSON.stringify(value));
  } catch {
    // memory only
  }
}

/** Read-modify-write, one at a time per table */
const queues = new Map<Name, Promise<unknown>>();
function mutate<N extends Name, R>(name: N, fn: (v: Tables[N]) => R): Promise<R> {
  const run = (queues.get(name) ?? Promise.resolve()).then(async () => {
    const v = await load(name, true);
    const r = fn(v);
    await save(name, v);
    return r;
  });
  queues.set(
    name,
    run.catch(() => {}),
  );
  return run;
}

const nextId = (rows: { id: number }[]) => rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;

/* ---------------- http helpers ---------------- */

class HttpError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

const str = (v: unknown, min: number, max: number, msg: string) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (s.length < min || s.length > max) throw new HttpError(msg);
  return s;
};
const optStr = (v: unknown, max: number) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
const id = (s: string) => {
  const n = Number(s);
  if (!Number.isInteger(n) || n < 1) throw new HttpError("Неверный id");
  return n;
};
const missing: Record<string, string> = {
  Заявка: "Заявка не найдена",
  Запись: "Запись не найдена",
  Услуга: "Услуга не найдена",
  Отзыв: "Отзыв не найден",
  Сообщение: "Сообщение не найдено",
};
function notFound(what: string): never {
  throw new HttpError(missing[what] ?? "Не найдено", 404);
}

/* ---------------- visitor session ---------------- */

let visitorId: string | null = null;
function currentSessionId(): string {
  if (visitorId) return visitorId;
  try {
    visitorId = localStorage.getItem("usta:visitor");
  } catch {
    // ignore
  }
  if (!visitorId) {
    visitorId = crypto.randomUUID();
    try {
      localStorage.setItem("usta:visitor", visitorId);
    } catch {
      // ignore
    }
  }
  return visitorId;
}

async function ensureSession(channel: "web" | "telegram") {
  const sid = currentSessionId();
  await mutate("sessions", (rows) => {
    const s = rows.find((r) => r.id === sid);
    if (s) s.lastMessageAt = now();
    else rows.push({ id: sid, channel, createdAt: now(), lastMessageAt: now() });
  });
  return sid;
}

const ordered = (rows: Msg[]) =>
  [...rows].sort((a, b) => (a.replyTo ?? a.id) - (b.replyTo ?? b.id) || a.id - b.id);

const toPublic = (m: Msg) => ({
  id: m.id,
  role: m.role,
  content: m.content,
  source: m.source,
  replyTo: m.replyTo,
  editedAt: m.editedAt,
  createdAt: m.createdAt,
});
const toAdmin = (m: Msg): AdminMessage => ({ ...toPublic(m), sessionId: m.sessionId });

async function addMessage(input: Omit<Msg, "id" | "createdAt" | "editedAt">): Promise<Msg> {
  return mutate("messages", (rows) => {
    const m: Msg = { ...input, id: nextId(rows), createdAt: now(), editedAt: null };
    rows.push(m);
    if (rows.length > MAX_MESSAGES) rows.splice(0, rows.length - MAX_MESSAGES);
    return m;
  });
}

/* ---------------- assistant ---------------- */

function trigrams(s: string): Set<string> {
  const set = new Set<string>();
  for (const w of s.split(/[^\p{L}\p{N}]+/u).filter(Boolean)) {
    const p = `  ${w} `;
    for (let i = 0; i < p.length - 2; i++) set.add(p.slice(i, i + 3));
  }
  return set;
}
function jaccard(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  let common = 0;
  a.forEach((x) => b.has(x) && common++);
  return common / (a.size + b.size - common);
}
/** pg_trgm word_similarity: best match of `needle` against any run of words in `hay` */
function wordSimilarity(needle: string, hay: string) {
  const q = trigrams(needle);
  const words = hay.split(" ").filter(Boolean);
  let best = 0;
  for (let i = 0; i < words.length; i++)
    for (let j = i + 1; j <= words.length; j++)
      best = Math.max(best, jaccard(q, trigrams(words.slice(i, j).join(" "))));
  return best;
}
function score(question: string, stored: string) {
  const q = normalizeQuestion(question);
  const n = normalizeQuestion(stored);
  if (!q || !n) return 0;
  return Math.max(
    jaccard(trigrams(n), trigrams(q)),
    wordSimilarity(q, n),
    wordSimilarity(n, q) * 0.95,
  );
}

const THRESHOLD = 0.55;

async function answerQuestion(
  question: string,
  history: { role: "user" | "assistant"; content: string }[],
) {
  const qa = await load("qa");
  const best = qa
    .filter((e) => e.isPublished)
    .map((e) => ({ e, s: score(question, e.question) }))
    .sort(
      (a, b) =>
        b.s - a.s ||
        Number(b.e.source === "admin") - Number(a.e.source === "admin") ||
        b.e.hits - a.e.hits,
    )[0];
  if (best && best.s >= THRESHOLD) {
    await mutate("qa", (rows) => {
      const r = rows.find((x) => x.id === best.e.id);
      if (r) r.hits += 1;
    });
    return { content: best.e.answer, source: "base" as const, qaId: best.e.id };
  }

  const settings = await load("settings");
  const sample = await cap<Sample>("sample");
  if (sample) {
    try {
      const services = (await load("services")).filter((s) => s.isActive);
      const knowledge = qa
        .filter((e) => e.isPublished)
        .sort(
          (a, b) => Number(b.source === "admin") - Number(a.source === "admin") || b.hits - a.hits,
        )
        .slice(0, 40);
      const system = buildSystemPrompt(settings, services, knowledge);
      const transcript = history
        .slice(-6)
        .map((t) => `${t.role === "user" ? "Клиент" : "Ассистент"}: ${t.content}`)
        .join("\n");
      const prompt = `${system}\n\n${transcript ? `Предыдущие сообщения:\n${transcript}\n\n` : ""}Новый вопрос клиента: ${question}\n\nВерни только JSON.`;
      const { text } = await sample(prompt, { modelTier: "quick", cache: false });
      const reply = parseAgentReply(text);
      let qaId: number | null = null;
      if (shouldStore(question, reply.reusable)) {
        qaId = await mutate("qa", (rows) => {
          const e: QaEntry = {
            id: nextId(rows),
            question: reply.question ?? question,
            answer: reply.answer,
            source: "ai",
            isPublished: true,
            hits: 0,
            createdAt: now(),
            updatedAt: now(),
          };
          rows.unshift(e);
          return e.id;
        });
      }
      return { content: reply.answer, source: "ai" as const, qaId };
    } catch (e) {
      console.error("sample failed", e);
    }
  }
  return {
    content: `Сейчас не получается ответить автоматически. Позвоните нам ${settings.contacts.phone} или оставьте заявку, мастер перезвонит в течение 15 минут в рабочее время.`,
    source: "fallback" as const,
    qaId: null,
  };
}

async function replyTo(sessionId: string, user: Msg) {
  const all = ordered((await load("messages", true)).filter((m) => m.sessionId === sessionId));
  const idx = all.findIndex((m) => m.id === user.id);
  const history = all
    .slice(0, idx === -1 ? all.length : idx)
    .map((m) => ({ role: m.role, content: m.content }));
  const a = await answerQuestion(user.content, history);
  return addMessage({
    sessionId,
    role: "assistant",
    content: a.content,
    source: a.source,
    qaId: a.qaId,
    replyTo: user.id,
  });
}

/* ---------------- routes ---------------- */

type Req = { method: string; path: string; body: Record<string, unknown> };
type Handler = (req: Req, params: string[]) => Promise<[number, unknown]>;
const routes: [string, RegExp, Handler][] = [];
const on = (method: string, pattern: string, h: Handler) =>
  routes.push([method, new RegExp(`^${pattern.replace(/:id/g, "([^/]+)")}$`), h]);

on("GET", "/api/site", async () => {
  const [settings, services, reviews] = await Promise.all([
    load("settings"),
    load("services"),
    load("reviews"),
  ]);
  return [
    200,
    {
      settings,
      services: services.filter((s) => s.isActive).sort((a, b) => a.sort - b.sort),
      reviews: reviews.filter((r) => r.isPublished),
    },
  ];
});

/* chat (visitor) */
on("GET", "/api/chat", async () => {
  const sid = currentSessionId();
  const rows = (await load("messages", true)).filter((m) => m.sessionId === sid);
  return [200, { messages: ordered(rows).map(toPublic) }];
});
on("POST", "/api/chat", async (req) => {
  const message = str(req.body.message, 1, 1000, "Напишите вопрос");
  const sid = await ensureSession("web");
  const user = await addMessage({
    sessionId: sid,
    role: "user",
    content: message,
    source: null,
    qaId: null,
    replyTo: null,
  });
  const assistant = await replyTo(sid, user);
  return [200, { user: toPublic(user), assistant: toPublic(assistant) }];
});
on("DELETE", "/api/chat", async () => {
  const sid = currentSessionId();
  await mutate("messages", (rows) => {
    const keep = rows.filter((m) => m.sessionId !== sid);
    rows.splice(0, rows.length, ...keep);
  });
  return [200, { ok: true }];
});

async function ownMessage(raw: string) {
  const mid = id(raw);
  const msg = (await load("messages", true)).find((m) => m.id === mid);
  if (!msg || msg.sessionId !== currentSessionId())
    throw new HttpError("Сообщение не найдено", 404);
  if (msg.role !== "user") throw new HttpError("Можно менять только свои сообщения", 403);
  return msg;
}
on("PATCH", "/api/chat/messages/:id", async (req, [raw]) => {
  const msg = await ownMessage(raw);
  const content = str(req.body.content, 1, 1000, "Сообщение не может быть пустым");
  const user = await mutate("messages", (rows) => {
    const keep = rows.filter((m) => m.replyTo !== msg.id);
    rows.splice(0, rows.length, ...keep);
    const m = rows.find((x) => x.id === msg.id)!;
    m.content = content;
    m.editedAt = now();
    return { ...m };
  });
  const assistant = await replyTo(msg.sessionId, user);
  return [200, { user: toPublic(user), assistant: toPublic(assistant) }];
});
on("DELETE", "/api/chat/messages/:id", async (_req, [raw]) => {
  const msg = await ownMessage(raw);
  const deletedIds = await mutate("messages", (rows) => {
    const gone = rows.filter((m) => m.id === msg.id || m.replyTo === msg.id).map((m) => m.id);
    const keep = rows.filter((m) => !gone.includes(m.id));
    rows.splice(0, rows.length, ...keep);
    return gone;
  });
  return [200, { deletedIds }];
});

/* gift game */
on("POST", "/api/promo", async (req) => {
  const score = Number(req.body.score);
  const seconds = Number(req.body.seconds);
  const verdict = judgeRun({ score: Math.floor(score), seconds });
  if ("error" in verdict) throw new HttpError(verdict.error, 422);
  const promo: Promo = {
    code: makePromoCode(verdict.discount, (n) => crypto.getRandomValues(new Uint8Array(n))),
    discount: verdict.discount,
    score: Math.floor(score),
    createdAt: now(),
  };
  await mutate("promos", (rows) => {
    rows.unshift(promo);
    rows.splice(500);
  });
  return [201, { code: promo.code, discount: promo.discount }];
});

/* feedback */
on("POST", "/api/feedback", async (req) => {
  const b = req.body;
  const name = str(b.name, 2, 80, "Введите имя");
  const phone = typeof b.phone === "string" ? b.phone : "";
  if (!isValidUzPhone(phone)) throw new HttpError("Номер в формате +998 90 123-45-67");
  let plate: string | null = null;
  if (typeof b.plate === "string" && b.plate.trim()) {
    plate = b.plate.trim().toUpperCase();
    if (!/^\d{2}[A-Z]\d{3}[A-Z]{2}$|^\d{5}[A-Z]{3}$/.test(plate))
      throw new HttpError("Неверный госномер");
  }
  let promo: Promo | null = null;
  if (typeof b.promoCode === "string" && b.promoCode.trim()) {
    const code = normalizePromo(b.promoCode);
    promo = (await load("promos")).find((p) => p.code === code) ?? null;
    if (!promo) throw new HttpError("Промокод не найден", 422);
  }
  const item = await mutate("feedback", (rows) => {
    const f: Feedback = {
      id: nextId(rows),
      name,
      phone: formatPhoneUz(phone),
      car: optStr(b.car, 80),
      plate,
      service: optStr(b.service, 120),
      message: optStr(b.message, 1000),
      channel: b.channel === "telegram" ? "telegram" : "web",
      status: "new",
      telegramSent: false,
      promoCode: promo?.code ?? null,
      discount: promo?.discount ?? null,
      createdAt: now(),
    };
    rows.unshift(f);
    return f;
  });
  return [201, { ok: true, id: item.id, telegramSent: false }];
});

/* admin */
on("POST", "/api/admin/logout", async () => [200, { ok: true }]);
on("POST", "/api/admin/login", async () => [200, { ok: true }]);

on("GET", "/api/admin/stats", async () => {
  const [feedback, messages, qa, sessions] = await Promise.all([
    load("feedback", true),
    load("messages", true),
    load("qa", true),
    load("sessions", true),
  ]);
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const users = messages.filter((m) => m.role === "user");
  const stats: Stats = {
    feedbackNew: feedback.filter((f) => f.status === "new").length,
    feedbackTotal: feedback.length,
    questionsToday: users.filter((m) => new Date(m.createdAt) >= since).length,
    answeredFromBase: messages.filter((m) => m.source === "base").length,
    answeredByAi: messages.filter((m) => m.source === "ai").length,
    qaTotal: qa.length,
    qaAi: qa.filter((e) => e.source === "ai").length,
    sessions: sessions.length,
    latestFeedback: [...feedback]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6),
    latestQuestions: [...users]
      .sort((a, b) => b.id - a.id)
      .slice(0, 6)
      .map((m) => ({ id: m.id, content: m.content, source: m.source, createdAt: m.createdAt })),
  };
  return [200, stats];
});

on("GET", "/api/admin/feedback", async () => [
  200,
  {
    items: (await load("feedback", true)).sort(
      (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id,
    ),
  },
]);
on("PATCH", "/api/admin/feedback/:id", async (req, [raw]) => {
  const fid = id(raw);
  const status = req.body.status;
  if (status !== "new" && status !== "in_progress" && status !== "done")
    throw new HttpError("Неверный статус");
  const item = await mutate("feedback", (rows) => {
    const f = rows.find((r) => r.id === fid);
    if (f) f.status = status;
    return f;
  });
  if (!item) notFound("Заявка");
  return [200, { item }];
});
on("DELETE", "/api/admin/feedback/:id", async (_r, [raw]) =>
  removeRow("feedback", id(raw), "Заявка"),
);

async function removeRow(
  name: "feedback" | "qa" | "services" | "reviews",
  rid: number,
  what: string,
): Promise<[number, unknown]> {
  const ok = await mutate(name, (rows: { id: number }[]) => {
    const i = rows.findIndex((r) => r.id === rid);
    if (i !== -1) rows.splice(i, 1);
    return i !== -1;
  });
  if (!ok) notFound(what);
  return [200, { ok: true }];
}

/* chats */
on("GET", "/api/admin/chats", async () => {
  const [sessions, messages] = await Promise.all([load("sessions", true), load("messages", true)]);
  const items: ChatSessionRow[] = sessions
    .map((s) => {
      const own = messages.filter((m) => m.sessionId === s.id);
      const lastUser = own.filter((m) => m.role === "user").sort((a, b) => b.id - a.id)[0];
      return {
        id: s.id,
        channel: s.channel,
        createdAt: s.createdAt,
        lastMessageAt: s.lastMessageAt,
        messageCount: own.length,
        preview: lastUser?.content ?? null,
      };
    })
    .filter((s) => s.messageCount > 0)
    .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  return [200, { items }];
});
on("GET", "/api/admin/chats/:id", async (_r, [sid]) => [
  200,
  {
    messages: ordered((await load("messages", true)).filter((m) => m.sessionId === sid)).map(
      toAdmin,
    ),
  },
]);
on("DELETE", "/api/admin/chats/:id", async (_r, [sid]) => {
  await mutate("messages", (rows) => {
    const keep = rows.filter((m) => m.sessionId !== sid);
    rows.splice(0, rows.length, ...keep);
  });
  await mutate("sessions", (rows) => {
    const keep = rows.filter((s) => s.id !== sid);
    rows.splice(0, rows.length, ...keep);
  });
  return [200, { ok: true }];
});
on("PUT", "/api/admin/messages/:id", async (req, [raw]) => {
  const mid = id(raw);
  const content = str(req.body.content, 1, 2000, "Сообщение пустое");
  const item = await mutate("messages", (rows) => {
    const m = rows.find((r) => r.id === mid);
    if (m) {
      m.content = content;
      m.editedAt = now();
    }
    return m;
  });
  if (!item) notFound("Сообщение");
  return [200, { item: toAdmin(item) }];
});
on("DELETE", "/api/admin/messages/:id", async (_r, [raw]) => {
  const mid = id(raw);
  const ok = await mutate("messages", (rows) => {
    const i = rows.findIndex((r) => r.id === mid);
    if (i !== -1) rows.splice(i, 1);
    return i !== -1;
  });
  if (!ok) notFound("Сообщение");
  return [200, { ok: true }];
});

/* qa */
on("GET", "/api/admin/qa", async () => [
  200,
  {
    items: (await load("qa", true)).sort(
      (a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id,
    ),
  },
]);
on("POST", "/api/admin/qa", async (req) => {
  const question = str(req.body.question, 3, 300, "Вопрос слишком короткий");
  const answer = str(req.body.answer, 2, 2000, "Ответ слишком короткий");
  const item = await mutate("qa", (rows) => {
    const e: QaEntry = {
      id: nextId(rows),
      question,
      answer,
      source: "admin",
      isPublished: req.body.isPublished !== false,
      hits: 0,
      createdAt: now(),
      updatedAt: now(),
    };
    rows.unshift(e);
    return e;
  });
  return [201, { item }];
});
on("PUT", "/api/admin/qa/:id", async (req, [raw]) => {
  const qid = id(raw);
  const b = req.body;
  const patch: Partial<QaEntry> = {};
  if (b.question !== undefined) patch.question = str(b.question, 3, 300, "Вопрос слишком короткий");
  if (b.answer !== undefined) patch.answer = str(b.answer, 2, 2000, "Ответ слишком короткий");
  if (typeof b.isPublished === "boolean") patch.isPublished = b.isPublished;
  if (b.source === "admin" || b.source === "ai") patch.source = b.source;
  const item = await mutate("qa", (rows) => {
    const e = rows.find((r) => r.id === qid);
    if (e) Object.assign(e, patch, { updatedAt: now() });
    return e;
  });
  if (!item) notFound("Запись");
  return [200, { item }];
});
on("DELETE", "/api/admin/qa/:id", async (_r, [raw]) => removeRow("qa", id(raw), "Запись"));

/* content */
on("GET", "/api/admin/settings", async () => [200, { settings: await load("settings", true) }]);
on("PUT", "/api/admin/settings", async (req) => {
  const s = req.body as unknown as SiteSettings;
  if (!s?.hero || !s.contacts || !s.workOrder) throw new HttpError("Неполные настройки");
  str(s.brand, 1, 60, "Укажите название");
  str(s.hero.title, 3, 160, "Заголовок слишком короткий");
  if (!s.workOrder.lines?.length) throw new HttpError("Добавьте хотя бы одну работу");
  s.assistant.suggestions = (s.assistant.suggestions ?? [])
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 6);
  const settings = await mutate("settings", (v) => {
    Object.assign(v, s);
    return v;
  });
  return [200, { settings }];
});

function serviceBody(b: Record<string, unknown>): Omit<Service, "id"> {
  const num = (v: unknown, d: number) =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : d;
  if (typeof b.priceFrom !== "number" || b.priceFrom < 0)
    throw new HttpError("Цена не может быть отрицательной");
  return {
    category: str(b.category, 1, 40, "Укажите категорию"),
    title: str(b.title, 2, 120, "Укажите название"),
    description: optStr(b.description, 300) ?? "",
    priceFrom: num(b.priceFrom, 0),
    priceTo: typeof b.priceTo === "number" ? num(b.priceTo, 0) : null,
    isFrom: b.isFrom !== false,
    duration: optStr(b.duration, 30) ?? "",
    sort: num(b.sort, 100),
    isActive: b.isActive !== false,
  };
}
on("GET", "/api/admin/services", async () => [
  200,
  { items: (await load("services", true)).sort((a, b) => a.sort - b.sort || a.id - b.id) },
]);
on("POST", "/api/admin/services", async (req) => {
  const body = serviceBody(req.body);
  const item = await mutate("services", (rows) => {
    const s = { ...body, id: nextId(rows) };
    rows.push(s);
    return s;
  });
  return [201, { item }];
});
on("PUT", "/api/admin/services/:id", async (req, [raw]) => {
  const sid = id(raw);
  const body = serviceBody(req.body);
  const item = await mutate("services", (rows) => {
    const s = rows.find((r) => r.id === sid);
    if (s) Object.assign(s, body);
    return s;
  });
  if (!item) notFound("Услуга");
  return [200, { item }];
});
on("DELETE", "/api/admin/services/:id", async (_r, [raw]) =>
  removeRow("services", id(raw), "Услуга"),
);

function reviewBody(b: Record<string, unknown>): Omit<Review, "id" | "createdAt"> {
  const rating = Number(b.rating);
  return {
    author: str(b.author, 2, 80, "Укажите имя"),
    car: optStr(b.car, 80) ?? "",
    text: str(b.text, 5, 1000, "Текст отзыва слишком короткий"),
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : 5,
    isPublished: b.isPublished !== false,
  };
}
on("GET", "/api/admin/reviews", async () => [
  200,
  { items: (await load("reviews", true)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) },
]);
on("POST", "/api/admin/reviews", async (req) => {
  const body = reviewBody(req.body);
  const item = await mutate("reviews", (rows) => {
    const r = { ...body, id: nextId(rows), createdAt: now() };
    rows.unshift(r);
    return r;
  });
  return [201, { item }];
});
on("PUT", "/api/admin/reviews/:id", async (req, [raw]) => {
  const rid = id(raw);
  const body = reviewBody(req.body);
  const item = await mutate("reviews", (rows) => {
    const r = rows.find((x) => x.id === rid);
    if (r) Object.assign(r, body);
    return r;
  });
  if (!item) notFound("Отзыв");
  return [200, { item }];
});
on("DELETE", "/api/admin/reviews/:id", async (_r, [raw]) => removeRow("reviews", id(raw), "Отзыв"));

/* ---------------- fetch shim ---------------- */

export function installFetchShim() {
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const path = url.startsWith("/") ? url.split("?")[0] : null;
    if (!path?.startsWith("/api/")) return real(input, init);
    const method = (init?.method ?? "GET").toUpperCase();
    let body: Record<string, unknown> = {};
    try {
      body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    } catch {
      body = {};
    }
    const reply = (status: number, data: unknown) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" },
      });
    for (const [m, re, h] of routes) {
      const match = m === method && re.exec(path);
      if (!match) continue;
      try {
        const [status, data] = await h(
          { method, path, body },
          match.slice(1).map(decodeURIComponent),
        );
        return reply(status, data);
      } catch (e) {
        if (e instanceof HttpError) return reply(e.status, { error: e.message });
        console.error(e);
        return reply(500, { error: "Внутренняя ошибка" });
      }
    }
    return reply(404, { error: "Не найдено" });
  };
}
