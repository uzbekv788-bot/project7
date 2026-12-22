import "server-only";
import { randomUUID } from "node:crypto";
import { isRepeat, shuffle, shuffleOptions } from "../quiz";
import { THEMES, type Provider, type Question } from "../types";
import { AiError } from "./errors";
import { buildGeneratePrompt, buildVerifyPrompt, sampleFacts } from "./prompt";
import { callModel, resolveProvider } from "./providers";
import { QUESTIONS_JSON_SCHEMA, VERDICTS_JSON_SCHEMA, rawQuestionSchema, verdictsSchema, type GenerateRequest, type RawQuestion } from "./schema";

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// Models sometimes translate these two words even when told not to.
const TRUE = new Set(["true", "правда", "верно", "истина"]);
const FALSE = new Set(["false", "ложь", "неверно"]);

/** Names left untranslated in Russian text. Game titles and studio names may stay in Latin. */
const LATIN_OK = /God of War|Ragnar(ö|o)k|Valhalla|Ascension|Chains of Olympus|Ghost of Sparta|PSP|PlayStation|Ready at Dawn|Bluepoint Games|Sucker Punch|Guerrilla Games|Santa Monica Studio|\b[IVX]+\b/g;
const strayLatin = (q: RawQuestion) => {
  const options = q.format === "truefalse" ? [] : [q.correct, ...q.wrong];
  return [q.question, q.explanation, ...options].some((t) => /\p{Script=Latin}{2,}/u.test(t.replace(LATIN_OK, "")));
};

/** Structural checks that need no model. Returns only questions that can be shown. */
export function validateQuestions(raw: unknown, r: GenerateRequest): Question[] {
  const list = (raw as { questions?: unknown[] })?.questions;
  if (!Array.isArray(list)) return [];
  const kept: Question[] = [];
  for (const item of list) {
    const parsed = rawQuestionSchema.safeParse(item);
    if (!parsed.success) continue;
    const q = parsed.data;
    if (r.game !== "all" && q.game !== r.game) continue;
    if (r.kind === "truefalse" && q.format !== "truefalse") continue;
    if (r.kind !== "truefalse" && r.kind !== "mixed" && q.format !== "multiple") continue;
    if ((THEMES as readonly string[]).includes(r.kind) && q.theme !== r.kind) continue;

    // The right script, in the text a visitor reads.
    if (/[а-яё]/i.test(q.question) !== (r.lang === "ru") || /[а-яё]/i.test(q.explanation) !== (r.lang === "ru")) continue;

    if (/checked facts|the facts (say|state)|(в|из|согласно) (проверенн\S* )?факт/i.test(q.explanation)) continue;
    if (r.lang === "ru" && strayLatin(q)) continue;

    let options: string[], answer: number;
    if (q.format === "truefalse") {
      const c = norm(q.correct);
      if (!TRUE.has(c) && !FALSE.has(c)) continue;
      options = ["True", "False"];
      answer = TRUE.has(c) ? 0 : 1;
    } else {
      options = [q.correct, ...q.wrong];
      if (options.length !== 4 || new Set(options.map(norm)).size !== 4) continue;
      if (options.some((o) => /\b(all|none|both) of (the|these)\b|все (выше)?перечисленн|всё (выше)?перечисленн|ничего из|ни один из/i.test(o))) continue;
      const a = norm(q.correct);
      if (a.length > 4 && ` ${norm(q.question)} `.includes(` ${a} `)) continue; // gives itself away
      answer = 0;
    }
    if (isRepeat(q.question, [...r.avoid, ...kept.map((k) => k.question)])) continue;
    kept.push(shuffleOptions({
      id: randomUUID(), game: q.game, theme: q.theme, difficulty: r.difficulty, format: q.format,
      question: q.question, options, answer, explanation: q.explanation, source: "ai", lang: r.lang,
    }));
  }
  return kept;
}

/** Keeps a question only if the checker, answering blind, reaches the same answer. */
export function applyVerdicts(questions: Question[], raw: unknown): Question[] {
  const parsed = verdictsSchema.safeParse(raw);
  if (!parsed.success) return [];
  const byNumber = new Map(parsed.data.verdicts.map((v) => [v.n, v]));
  return questions.filter((q, i) => {
    const v = byNumber.get(i + 1);
    return v?.sound === true && v.answer === q.answer + 1;
  });
}

export async function generateQuestions(r: GenerateRequest): Promise<{ provider: Provider; questions: Question[]; rejected: number }> {
  const provider = resolveProvider(r.provider);
  const deadline = Date.now() + 50_000;
  const signal = AbortSignal.timeout(50_000);
  const facts = sampleFacts(r);
  const raw = await callModel(provider, buildGeneratePrompt(r, facts), {
    schemaName: "quiz", schema: QUESTIONS_JSON_SCHEMA, temperature: 0.7, maxTokens: r.lang === "ru" ? 3600 : 2600, signal,
  });
  const candidates = validateQuestions(raw, r);
  if (!candidates.length) throw new AiError("no_valid_questions", "None of the generated questions passed the checks.", 502);

  const verify = () => callModel(provider, buildVerifyPrompt(candidates, facts), {
    schemaName: "verdicts", schema: VERDICTS_JSON_SCHEMA, temperature: 0, maxTokens: 1500, signal,
  });
  // Free tiers cap tokens per minute. If the check hits that cap, wait here: failing now would
  // throw away questions already paid for, and writing them again would hit the same cap.
  let verdicts: unknown;
  for (;;) {
    try { verdicts = await verify(); break; }
    catch (e) {
      const wait = e instanceof AiError && (e.code === "rate_limited" || e.code === "provider_busy") ? ((e.retryAfter ?? 5) + 0.5) * 1000 : Infinity;
      if (Date.now() + wait + 5_000 > deadline) throw e;
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  const passed = applyVerdicts(candidates, verdicts);
  if (!passed.length) throw new AiError("no_valid_questions", "None of the generated questions passed the checks.", 502);
  return { provider, questions: shuffle(passed).slice(0, r.count), rejected: (raw as { questions: unknown[] }).questions.length - passed.length };
}
