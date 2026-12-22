import { ARCHIVE } from "./data/archive";
import { DIFFICULTIES, THEMES, type Question, type QuizSettings, type Theme } from "./types";

export function shuffle<T>(items: readonly T[], rnd: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function shuffleOptions(q: Question): Question {
  if (q.format === "truefalse") return q;
  // Shuffle positions, not text, so both languages stay lined up.
  const order = shuffle(q.options.map((_, i) => i));
  return {
    ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer),
    ...(q.ru ? { ru: { ...q.ru, options: order.map((i) => q.ru!.options[i]) } } : {}),
  };
}

const STOP = new Set("the a an of in to is are was were what which who whom whose does do did by for on at and or from his her its with that this god war kratos в во на с со к ко о об из за у от по для и а но не что кто как какой какая какое какие какого какую каком чей чья чьё кого кому чем где куда почему его её их он она это этот бог бога войны кратос кратоса кратосу".split(" "));

/** Crude stem: drops Russian case endings so "Тора" and "Тором" still match. */
const stem = (w: string) => (/[а-я]/.test(w) && w.length > 5 ? w.slice(0, 5) : w);

export const tokens = (s: string) =>
  new Set(s.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").split(" ").filter((w) => w && !STOP.has(w)).map(stem));

/** Word overlap from 0 to 1, ignoring filler words. */
export function similarity(a: string, b: string): number {
  const x = tokens(a), y = tokens(b);
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const w of x) if (y.has(w)) shared++;
  return shared / (x.size + y.size - shared);
}

export const isRepeat = (question: string, seen: readonly string[], limit = 0.6) =>
  seen.some((s) => similarity(question, s) >= limit);

/**
 * Draws from the archive. Game and kind are strict; difficulty prefers the
 * nearest level, because the archive is finite. Recently seen questions go last.
 */
export function drawArchive(s: QuizSettings, seen: readonly string[] = []): Question[] {
  const level = DIFFICULTIES.indexOf(s.difficulty);
  const recent = new Set(seen);
  const pool = ARCHIVE.filter(
    (q) =>
      (s.game === "all" || q.game === s.game) &&
      (s.kind === "mixed" || s.kind === q.format || (THEMES as readonly string[]).includes(s.kind) && q.theme === (s.kind as Theme)),
  );
  const cost = (q: Question) => Math.abs(DIFFICULTIES.indexOf(q.difficulty) - level) + (recent.has(q.question) ? 10 : 0);
  return shuffle(shuffle(pool).sort((a, b) => cost(a) - cost(b)).slice(0, s.count)).map(shuffleOptions);
}

/** Index into the rank list, from 0 (lowest) to 4 (a perfect score). */
export const rankFor = (percent: number) => (percent === 100 ? 4 : percent >= 80 ? 3 : percent >= 60 ? 2 : percent >= 40 ? 1 : 0);
