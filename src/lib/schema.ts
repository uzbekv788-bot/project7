import { z } from "zod";
import { LANGS, LENGTHS, PLATFORMS, TONES } from "./types";

export const generateInputSchema = z.object({
  platform: z.enum(PLATFORMS),
  topic: z.string().trim().min(3).max(500),
  audience: z.string().trim().max(200).default(""),
  keywords: z.string().trim().max(200).default(""),
  tone: z.enum(TONES),
  length: z.enum(LENGTHS),
  emoji: z.boolean().default(true),
  hashtags: z.boolean().default(true),
  cta: z.boolean().default(true),
  lang: z.enum(LANGS).default("ru"),
});

export const generateOutputSchema = z.object({
  title: z.string().default(""),
  text: z.string().min(1),
  hashtags: z.array(z.string()).default([]),
});
