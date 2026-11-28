export const PLATFORMS = ["instagram", "telegram", "vk", "tiktok", "x"] as const;
export const TONES = ["friendly", "expert", "humor", "inspiring", "selling"] as const;
export const LENGTHS = ["short", "medium", "long"] as const;
export const LANGS = ["ru", "en"] as const;

export type Platform = (typeof PLATFORMS)[number];
export type Tone = (typeof TONES)[number];
export type Length = (typeof LENGTHS)[number];
export type Lang = (typeof LANGS)[number];

export interface GenerateInput {
  platform: Platform;
  topic: string;
  audience: string;
  keywords: string;
  tone: Tone;
  length: Length;
  emoji: boolean;
  hashtags: boolean;
  cta: boolean;
  lang: Lang;
}

export interface GenerateOutput {
  title: string;
  text: string;
  hashtags: string[];
}

export interface HistoryItem {
  id: string;
  createdAt: number;
  input: GenerateInput;
  output: GenerateOutput;
}
