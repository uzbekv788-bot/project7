export const PLATFORMS = ["instagram", "telegram", "vk", "tiktok", "x"] as const;
export const TONES = ["friendly", "expert", "humor", "inspiring", "selling"] as const;
export const LENGTHS = ["short", "medium", "long"] as const;
export const LANGS = ["ru", "en"] as const;
export const MODES = ["topic", "text"] as const;

export type Platform = (typeof PLATFORMS)[number];
export type Tone = (typeof TONES)[number];
export type Length = (typeof LENGTHS)[number];
export type Lang = (typeof LANGS)[number];
export type Mode = (typeof MODES)[number];

export interface GenerateInput {
  platform: Platform;
  /** "topic": write from a short topic; "text": turn the user's own draft into a post. */
  mode: Mode;
  topic: string;
  sourceText: string;
  audience: string;
  keywords: string;
  tone: Tone;
  length: Length;
  emoji: boolean;
  hashtags: boolean;
  cta: boolean;
  lang: Lang;
  /** Generate a matching photo with Gemini after the text. */
  image: boolean;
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
  /** Compressed JPEG data URL of the generated photo, if any. */
  image?: string;
}

export interface ImageInput {
  platform: Platform;
  title: string;
  text: string;
}
