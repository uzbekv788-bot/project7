import { z } from "zod";
import { DIFFICULTIES, GAME_IDS, LANGS, PROVIDERS, QUESTION_KINDS, THEMES } from "../types";

export const BATCH_SIZE = 5;

export const requestSchema = z.object({
  provider: z.enum(PROVIDERS).optional(),
  lang: z.enum(LANGS).default("en"),
  count: z.number().int().min(1).max(BATCH_SIZE),
  difficulty: z.enum(DIFFICULTIES),
  game: z.union([z.enum(GAME_IDS), z.literal("all")]),
  kind: z.enum(QUESTION_KINDS),
  /** Questions this visitor has already seen, newest last. */
  avoid: z.array(z.string().max(300)).max(60).default([]),
});
export type GenerateRequest = z.infer<typeof requestSchema>;

export const rawQuestionSchema = z.object({
  game: z.enum(GAME_IDS),
  theme: z.enum(THEMES),
  format: z.enum(["multiple", "truefalse"]),
  question: z.string().trim().min(12).max(340),
  correct: z.string().trim().min(1).max(120),
  wrong: z.array(z.string().trim().min(1).max(120)).max(3),
  explanation: z.string().trim().min(15).max(500),
});
export type RawQuestion = z.infer<typeof rawQuestionSchema>;

const obj = (properties: Record<string, unknown>) => ({
  type: "object", properties, required: Object.keys(properties), additionalProperties: false,
});

/** JSON Schema handed to the providers' structured-output modes. */
export const QUESTIONS_JSON_SCHEMA = obj({
  questions: {
    type: "array",
    items: obj({
      game: { type: "string", enum: [...GAME_IDS] },
      theme: { type: "string", enum: [...THEMES] },
      format: { type: "string", enum: ["multiple", "truefalse"] },
      question: { type: "string" },
      correct: { type: "string" },
      wrong: { type: "array", items: { type: "string" } },
      explanation: { type: "string" },
    }),
  },
});

export const VERDICTS_JSON_SCHEMA = obj({
  verdicts: {
    type: "array",
    items: obj({
      n: { type: "integer" },
      answer: { type: "integer" },
      sound: { type: "boolean" },
    }),
  },
});
export const verdictsSchema = z.object({
  verdicts: z.array(z.object({ n: z.number(), answer: z.number(), sound: z.boolean() })),
});
