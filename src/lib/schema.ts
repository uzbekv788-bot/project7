import { z } from "zod";
import { sanitizeCover } from "./coverSpec";
import { LANGS, LENGTHS, MODES, PLATFORMS, TONES } from "./types";

export const generateInputSchema = z
  .object({
    platform: z.enum(PLATFORMS),
    mode: z.enum(MODES).default("topic"),
    topic: z.string().trim().max(500).default(""),
    sourceText: z.string().trim().max(3000).default(""),
    audience: z.string().trim().max(200).default(""),
    keywords: z.string().trim().max(200).default(""),
    tone: z.enum(TONES),
    length: z.enum(LENGTHS),
    emoji: z.boolean().default(true),
    hashtags: z.boolean().default(true),
    cta: z.boolean().default(true),
    lang: z.enum(LANGS).default("ru"),
    image: z.boolean().default(true),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "topic" && v.topic.length < 3) {
      ctx.addIssue({ code: "custom", path: ["topic"], message: "Topic must be at least 3 characters" });
    }
    if (v.mode === "text" && v.sourceText.length < 3) {
      ctx.addIssue({ code: "custom", path: ["sourceText"], message: "Text must be at least 3 characters" });
    }
  });

export { DEFAULT_PALETTE } from "./coverSpec";

export const coverSchema = z.unknown().transform((v, ctx) => {
  const c = sanitizeCover(v);
  if (!c) {
    ctx.addIssue({ code: "custom", message: "Invalid cover" });
    return z.NEVER;
  }
  return c;
});

export const generateOutputSchema = z.object({
  title: z.string().default(""),
  text: z.string().min(1),
  hashtags: z.array(z.string()).default([]),
  cover: coverSchema.optional().catch(undefined),
});

export const imageInputSchema = z.object({
  platform: z.enum(PLATFORMS),
  title: z.string().trim().max(200).default(""),
  text: z.string().trim().min(3).max(4000),
});
