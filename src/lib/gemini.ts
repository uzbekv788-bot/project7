import { GoogleGenAI, Type } from "@google/genai";
import { buildSystemInstruction, buildUserPrompt } from "./prompt";
import { generateOutputSchema } from "./schema";
import type { GenerateInput, GenerateOutput } from "./types";

export const DEFAULT_MODEL = "gemini-3.1-flash-lite";

export class MissingKeyError extends Error {}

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
  };
}

export async function generatePost(input: GenerateInput): Promise<GenerateOutput> {
  if (process.env.GEMINI_MOCK === "1") return mockGenerate(input);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new MissingKeyError("GEMINI_API_KEY is not set");

  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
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
        },
        required: ["title", "text", "hashtags"],
      },
    },
  });

  const parsed = generateOutputSchema.parse(JSON.parse(response.text ?? "{}"));
  return {
    ...parsed,
    hashtags: parsed.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).map((h) => h.replace(/\s+/g, "")),
  };
}
