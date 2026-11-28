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
    "Return JSON only, matching the schema: title (a short internal title, max 8 words), text (the post body WITHOUT hashtags), hashtags (array of strings starting with #), cover.",
    `cover is the design of an image card for the post: headline (catchy, max 6 words, in ${language}, no hashtags), emojis (1-3 emoji that depict the subject), palette (exactly 3 hex colors like #1e3a8a that match the mood of the topic: background start, background end, accent).`,
  ].join("\n");
}

export function buildUserPrompt(input: GenerateInput): string {
  const length = input.platform === "x" ? "under 240 characters" : LENGTH_TEXT[input.length];
  const source =
    input.mode === "text"
      ? [
          "Turn the user's own draft below into a polished post. Keep their facts, meaning and voice; do not add new facts.",
          `User's draft:\n"""\n${input.sourceText}\n"""`,
        ]
      : [`Topic: ${input.topic}`];
  const lines = [
    ...source,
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

const IMAGE_STYLE: Record<GenerateInput["platform"], string> = {
  instagram: "bright, aesthetic lifestyle photo, Instagram feed style",
  telegram: "clean editorial photo suitable for a channel post cover",
  vk: "friendly, natural photo for a community post",
  tiktok: "vertical, dynamic, eye-catching shot, TikTok cover style",
  x: "simple, bold photo that reads well at small size",
};

export const IMAGE_ASPECT: Record<GenerateInput["platform"], string> = {
  instagram: "4:5",
  telegram: "16:9",
  vk: "1:1",
  tiktok: "9:16",
  x: "16:9",
};

export function buildImagePrompt(platform: GenerateInput["platform"], title: string, text: string): string {
  return [
    `Create a photorealistic image to illustrate a ${PLATFORM_META[platform].name} post.`,
    title ? `Post title: ${title}` : "",
    `Post text: ${text.slice(0, 600)}`,
    `Style: ${IMAGE_STYLE[platform]}. High quality, natural light.`,
    "Do not render any text, letters, captions, logos or watermarks in the image.",
  ]
    .filter(Boolean)
    .join("\n");
}
