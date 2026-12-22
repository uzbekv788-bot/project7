export const GAME_IDS = [
  "gow1", "gow2", "gow3", "ascension", "chains", "ghost", "gow2018", "ragnarok", "valhalla",
] as const;
export type GameId = (typeof GAME_IDS)[number];

export const DIFFICULTIES = ["easy", "medium", "hard", "expert", "legendary"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const THEMES = ["characters", "lore", "weapons", "mythology", "bosses"] as const;
export type Theme = (typeof THEMES)[number];

/** What the visitor can tick: two formats, five themes, or everything. */
export const QUESTION_KINDS = ["multiple", "truefalse", ...THEMES, "mixed"] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];

export const COUNTS = [5, 10, 15, 20, 30] as const;
export const TIMERS = [0, 15, 30, 60] as const;

export const PROVIDERS = ["groq", "gemini"] as const;
export type Provider = (typeof PROVIDERS)[number];

export const LANGS = ["en", "ru"] as const;
export type Lang = (typeof LANGS)[number];

export interface Question {
  id: string;
  game: GameId;
  theme: Theme;
  difficulty: Difficulty;
  format: "multiple" | "truefalse";
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  source: "archive" | "ai";
  /** Language an AI question was written in. */
  lang?: Lang;
  /** Russian text of an archive question, with options in the same order. */
  ru?: { question: string; options: string[]; explanation: string };
}

export interface QuizSettings {
  source: "ai" | "archive";
  count: number;
  difficulty: Difficulty;
  game: GameId | "all";
  kind: QuestionKind;
  timer: number;
}

export interface QuizSession {
  settings: QuizSettings;
  questions: Question[];
}
