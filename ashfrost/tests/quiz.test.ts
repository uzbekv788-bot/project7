import { describe, expect, it } from "vitest";
import { drawArchive, isRepeat, rankFor, shuffleOptions, similarity } from "@/lib/quiz";
import { ARCHIVE } from "@/lib/data/archive";
import type { QuizSettings } from "@/lib/types";

const base: QuizSettings = { source: "archive", count: 10, difficulty: "medium", game: "all", kind: "mixed", timer: 0 };

describe("drawArchive", () => {
  it("returns the requested count without duplicates", () => {
    const d = drawArchive({ ...base, count: 30 });
    expect(new Set(d.map((q) => q.id)).size).toBe(30);
  });
  it("respects game and kind", () => {
    expect(drawArchive({ ...base, game: "gow3" }).every((q) => q.game === "gow3")).toBe(true);
    expect(drawArchive({ ...base, kind: "truefalse" }).every((q) => q.format === "truefalse")).toBe(true);
    expect(drawArchive({ ...base, kind: "bosses" }).every((q) => q.theme === "bosses")).toBe(true);
  });
  it("leaves seen questions until last", () => {
    const seen = ARCHIVE.slice(0, 40).map((q) => q.question);
    expect(drawArchive(base, seen).some((q) => seen.includes(q.question))).toBe(false);
  });
  it("keeps the marked answer right after shuffling", () => {
    for (const q of ARCHIVE) { const s = shuffleOptions(q); expect(s.options[s.answer]).toBe(q.options[q.answer]); expect(s.ru!.options[s.answer]).toBe(q.ru!.options[q.answer]); }
  });
});

it("spots rewordings but not different questions", () => {
  expect(isRepeat("Who kills Brok in Ragnarök?", ["In Ragnarök, who kills Brok?"])).toBe(true);
  expect(isRepeat("Кто убивает Брока в Ragnarök?", ["Кто в Ragnarök убивает Брока?"])).toBe(true);
  expect(similarity("Кто убивает Брока?", "Какое оружие создают в Свартальвхейме?")).toBeLessThan(0.3);
  expect(similarity("Who kills Brok?", "Which realm holds the Light of the elves?")).toBeLessThan(0.3);
});

it("ranks the whole range", () => {
  expect([0, 40, 60, 80, 100].map(rankFor)).toEqual([0, 1, 2, 3, 4]);
});
