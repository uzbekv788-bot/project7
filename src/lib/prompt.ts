import { PLATFORM_META } from "./platforms";
import type { GenerateInput } from "./types";

const TONE_TEXT: Record<GenerateInput["tone"], string> = {
  friendly: "friendly, warm and conversational",
  expert: "expert, confident and informative",
  humor: "witty and humorous, but still on topic",
  inspiring: "inspiring and motivating",
  selling: "persuasive and sales-oriented, focused on benefits",
};

const LENGTH_TEXT: Record<GenerateInput["length"], string> = {
  short: "40-80 words",
  medium: "100-180 words",
  long: "220-350 words",
};

const PLATFORM_RULES: Record<GenerateInput["platform"], string> = {
  instagram: "Instagram caption: strong first line hook, short paragraphs, line breaks.",
  telegram: "Telegram channel post: clear structure, may use short bold-style headings and lists.",
  vk: "VK community post: friendly storytelling, short paragraphs.",
  tiktok: "TikTok video caption: very punchy, trendy, first words must grab attention.",
  x: "X (Twitter) post: one concise message, MUST fit into 280 characters including hashtags.",
};

export function buildSystemInstruction(input: GenerateInput): string {
  const meta = PLATFORM_META[input.platform];
  const language = input.lang === "ru" ? "Russian" : "English";
  return [
    "You are a senior SMM copywriter who writes high-performing social media posts.",
    `Write in ${language}.`,
    `Platform: ${meta.name}. ${PLATFORM_RULES[input.platform]}`,
    `Hard limit: the post text plus hashtags must not exceed ${meta.limit} characters.`,
    "Never invent concrete facts, prices, dates or contacts that the user did not provide.",
    "Return JSON only, matching the schema: title (a short internal title, max 8 words), text (the post body WITHOUT hashtags), hashtags (array of strings starting with #).",
  ].join("\n");
}

export function buildUserPrompt(input: GenerateInput): string {
  const length = input.platform === "x" ? "under 240 characters" : LENGTH_TEXT[input.length];
  const lines = [
    `Topic: ${input.topic}`,
    input.audience ? `Target audience: ${input.audience}` : "",
    input.keywords ? `Keywords to include naturally: ${input.keywords}` : "",
    `Tone: ${TONE_TEXT[input.tone]}`,
    `Length: ${length}`,
    input.emoji ? "Use relevant emoji moderately." : "Do not use any emoji.",
    input.hashtags
      ? `Add ${input.platform === "x" ? "1-2" : "5-10"} relevant hashtags.`
      : "Return an empty hashtags array.",
    input.cta ? "End with a clear call to action." : "Do not add a call to action.",
  ];
  return lines.filter(Boolean).join("\n");
}
