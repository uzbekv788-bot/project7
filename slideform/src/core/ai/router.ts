import type { ProviderPreference } from "./contract";

/**
 * Provider selection (SPEC 9.2). Stage 6 runs on the mock provider only;
 * the real Gemini/Groq clients arrive in stage 7 and plug in here.
 */

export type ProviderId = "gemini" | "groq" | "mock";

export const isMock = () => process.env.LLM_MOCK === "1";

export function mockDelayMs(): number {
  const v = Number(process.env.LLM_MOCK_DELAY_MS ?? 120);
  return Number.isFinite(v) && v >= 0 ? v : 120;
}

export function geminiChain(): string[] {
  const primary = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
  const fallback = (process.env.GEMINI_FALLBACK_MODELS ?? "gemini-3.5-flash,gemini-3.1-flash-lite")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set([primary, ...fallback])];
}

export function groqModel(): string {
  return process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
}

export function providerStatus() {
  return {
    gemini: { configured: Boolean(process.env.GEMINI_API_KEY), model: geminiChain()[0]! },
    groq: { configured: Boolean(process.env.GROQ_API_KEY), model: groqModel() },
  };
}

export type Task = "generate" | "edit" | "style";

/** Ordered candidates for a task (SPEC 9.2). Edits prefer Groq, generation prefers Gemini. */
export function candidates(task: Task, pref: ProviderPreference): string[] {
  const gemini = "gemini";
  const groq = "groq";
  const base = task === "edit" ? [groq, gemini] : [gemini, groq];
  if (pref === "auto") return base;
  return [pref, ...base.filter((p) => p !== pref)];
}

/**
 * Resolves the provider used for a call. In mock mode everything goes to the mock;
 * otherwise the call is refused until the real clients exist (stage 7).
 */
export function resolveProvider(): { ok: true; provider: ProviderId } | { ok: false; message: string } {
  if (isMock()) return { ok: true, provider: "mock" };
  return {
    ok: false,
    message: "Провайдеры LLM ещё не подключены (этап 7). Для разработки задайте LLM_MOCK=1.",
  };
}

export type Routed = { provider: "gemini" | "groq"; model: string; fallbackFrom: string[] };
export type RouteResult =
  { ok: true; routed: Routed } | { ok: false; status: number; message: string; fallbackFrom: string[] };

export function modelFor(p: "gemini" | "groq"): string {
  return p === "gemini" ? geminiChain()[0]! : groqModel();
}

/**
 * Walks the candidate chain (SPEC 9.2). A failing candidate is skipped; with fallback
 * disabled only the first candidate is tried.
 */
export function routeTask(
  task: Task,
  pref: ProviderPreference,
  fallback: boolean,
  failing: ReadonlySet<string>,
): RouteResult {
  const tried: string[] = [];
  for (const p of candidates(task, pref)) {
    if (!failing.has(p)) {
      return {
        ok: true,
        routed: {
          provider: p as "gemini" | "groq",
          model: modelFor(p as "gemini" | "groq"),
          fallbackFrom: tried,
        },
      };
    }
    tried.push(p);
    if (!fallback) break;
  }
  return {
    ok: false,
    status: 503,
    message: fallback
      ? "Все провайдеры недоступны, попробуйте позже"
      : "Выбранный провайдер недоступен. Включите запасной вариант или выберите другой.",
    fallbackFrom: tried,
  };
}

/** Mock-mode failures: `x-mock-fail: gemini,groq` makes those providers return errors (dev and e2e only). */
export function mockFailing(req: Request): Set<string> {
  const raw = req.headers.get("x-mock-fail") ?? "";
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

/** Entry point for route handlers: mock-mode routing, otherwise refuses until stage 7. */
export function routeRequest(
  task: Task,
  pref: ProviderPreference,
  fallback: boolean,
  req: Request,
): RouteResult {
  if (!isMock()) {
    return {
      ok: false,
      status: 503,
      message: "Провайдеры LLM ещё не подключены (этап 7). Для разработки задайте LLM_MOCK=1.",
      fallbackFrom: [],
    };
  }
  return routeTask(task, pref, fallback, mockFailing(req));
}

export function jsonError(status: number, message: string, extra?: Record<string, unknown>): Response {
  return Response.json({ error: message, ...extra }, { status });
}
