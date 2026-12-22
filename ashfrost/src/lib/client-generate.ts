import { BATCH_SIZE } from "./ai/schema";
import type { AiErrorCode } from "./ai/errors";
import { isRepeat } from "./quiz";
import type { Lang, Provider, Question, QuizSettings } from "./types";

export class ForgeError extends Error {
  constructor(public code: AiErrorCode | "network", public questions: Question[]) { super(code); }
}
export interface Progress { questions: Question[]; waiting: number }

const sleep = (ms: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
  const stop = () => { clearTimeout(t); reject(signal.reason); };
  const t = setTimeout(() => { signal.removeEventListener("abort", stop); resolve(); }, ms);
  if (signal.aborted) stop(); else signal.addEventListener("abort", stop, { once: true });
});

/** Collects a quiz in small batches, so each request stays short enough for serverless hosts. */
export async function forgeQuiz(s: QuizSettings, lang: Lang, provider: Provider | undefined, seen: string[], onProgress: (p: Progress) => void, signal: AbortSignal): Promise<Question[]> {
  const got: Question[] = [];
  let misses = 0, waits = 0;
  while (got.length < s.count) {
    let res: Response, data: { questions?: Question[]; error?: { code: AiErrorCode; message: string; retryAfter?: number } };
    try {
      res = await fetch("/api/generate", {
        method: "POST", signal, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider, lang, count: Math.min(BATCH_SIZE, s.count - got.length), difficulty: s.difficulty, game: s.game, kind: s.kind,
          avoid: [...seen.slice(-(60 - got.length)), ...got.map((q) => q.question)].map((q) => q.slice(0, 300)),
        }),
      });
      data = await res.json();
    } catch (e) {
      if (signal.aborted) throw e;
      if (++misses < 3) { await sleep(1500, signal); continue; }
      throw new ForgeError("network", got);
    }
    if (res.ok && data.questions) {
      const before = got.length;
      for (const q of data.questions) if (got.length < s.count && !isRepeat(q.question, got.map((g) => g.question))) got.push(q);
      misses = got.length > before ? 0 : misses + 1;
      onProgress({ questions: [...got], waiting: 0 });
      if (misses >= 4) throw new ForgeError("no_valid_questions", got);
      continue;
    }
    const err = data.error;
    // Free tiers cap tokens per minute. A short wait is normal, so count it down.
    if ((err?.code === "rate_limited" || err?.code === "provider_busy") && (err.retryAfter ?? 5) <= 65 && ++waits <= 12) {
      for (let left = (err.retryAfter ?? 5) + 1; left > 0; left--) { onProgress({ questions: [...got], waiting: left }); await sleep(1000, signal); }
      onProgress({ questions: [...got], waiting: 0 });
      continue;
    }
    if ((err?.code === "no_valid_questions" || err?.code === "malformed") && ++misses < 4) continue;
    throw new ForgeError(err?.code ?? "provider_error", got);
  }
  return got;
}
