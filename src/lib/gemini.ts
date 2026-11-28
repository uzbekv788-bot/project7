import { GoogleGenAI, Type } from "@google/genai";
import { buildSystemInstruction, buildUserPrompt } from "./prompt";
import { generateOutputSchema } from "./schema";
import type { GenerateInput, GenerateOutput } from "./types";

export const DEFAULT_MODEL = "gemini-3.1-flash-lite";

export class MissingKeyError extends Error {}
export class BusyError extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isTransient(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  return (
    status === 503 ||
    status === 500 ||
    /UNAVAILABLE|high demand|overloaded/i.test(String((err as Error)?.message))
  );
}

/** Retries transient Gemini errors (503 "high demand") with a short backoff. */
export async function withRetry<T>(fn: () => Promise<T>, attempts = 3, delayMs = 800): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (err) {
      if (!isTransient(err)) throw err;
      if (i >= attempts - 1) throw new BusyError("Gemini is overloaded");
      await sleep(delayMs * (i + 1));
    }
  }
}

export function mockGenerate(input: GenerateInput): GenerateOutput {
  const ru = input.lang === "ru";
  const emoji = input.emoji ? "✨ " : "";
  const subject = input.mode === "text" ? input.sourceText : input.topic;
  const body = ru
    ? `${emoji}${subject}\n\nЭто тестовый пост для ${input.platform}. Он показывает, как будет выглядеть результат генерации.`
    : `${emoji}${subject}\n\nThis is a test post for ${input.platform}. It shows what a generated result looks like.`;
  const cta = input.cta ? (ru ? "\n\n👉 Пишите в комментариях!" : "\n\n👉 Tell us in the comments!") : "";
  return {
    title: ru ? "Тестовый пост" : "Test post",
    text: body + cta,
    hashtags: input.hashtags ? ["#smm", "#smmspark"] : [],
    cover: {
      headline: ru ? "Тестовая обложка" : "Test cover",
      emojis: ["☕", "✨"],
      palette: ["#1e1b4b", "#be185d", "#fbbf24"],
    },
  };
}

export async function generatePost(input: GenerateInput): Promise<GenerateOutput> {
  if (process.env.GEMINI_MOCK === "1") return mockGenerate(input);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new MissingKeyError("GEMINI_API_KEY is not set");

  const ai = new GoogleGenAI({ apiKey });
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
      contents: buildUserPrompt(input),
      config: {
        systemInstruction: buildSystemInstruction(input),
        temperature: 0.9,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            text: { type: Type.STRING },
            hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
            cover: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                emojis: { type: Type.ARRAY, items: { type: Type.STRING } },
                palette: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["headline", "emojis", "palette"],
            },
          },
          required: ["title", "text", "hashtags", "cover"],
        },
      },
    }),
  );

  const parsed = generateOutputSchema.parse(JSON.parse(response.text ?? "{}"));
  return {
    ...parsed,
    hashtags: parsed.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).map((h) => h.replace(/\s+/g, "")),
  };
}
