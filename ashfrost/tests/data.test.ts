import { describe, expect, it } from "vitest";
import { ARCHIVE } from "@/lib/data/archive";
import { ARCHIVE_RU } from "@/lib/data/archive.ru";
import { CHARACTERS, localCharacter } from "@/lib/data/characters";
import { FACTS } from "@/lib/data/lore-notes";
import { REALMS, localRealm } from "@/lib/data/realms";
import { DIFFICULTIES, GAME_IDS, THEMES } from "@/lib/types";

describe("archive", () => {
  it("has unique ids and well-formed options", () => {
    expect(new Set(ARCHIVE.map((q) => q.id)).size).toBe(ARCHIVE.length);
    for (const q of ARCHIVE) {
      expect(q.options.length, q.id).toBe(q.format === "multiple" ? 4 : 2);
      expect(new Set(q.options).size, q.id).toBe(q.options.length);
      expect(q.options[q.answer], q.id).toBeTruthy();
      expect(q.explanation.length, q.id).toBeGreaterThan(20);
    }
  });
  it("covers every game, theme and difficulty", () => {
    for (const g of GAME_IDS) expect(ARCHIVE.filter((q) => q.game === g).length, g).toBeGreaterThanOrEqual(5);
    for (const t of THEMES) expect(ARCHIVE.some((q) => q.theme === t), t).toBe(true);
    for (const d of DIFFICULTIES) expect(ARCHIVE.some((q) => q.difficulty === d), d).toBe(true);
  });
});

describe("Russian text", () => {
  const cyrillic = /[а-яё]/i;
  it("matches the archive row for row", () => {
    for (const g of GAME_IDS) expect(ARCHIVE_RU[g].length, g).toBe(ARCHIVE.filter((q) => q.game === g).length);
    for (const q of ARCHIVE) {
      expect(q.ru!.options.length, q.id).toBe(q.options.length);
      expect(new Set(q.ru!.options).size, q.id).toBe(q.options.length);
      expect(q.ru!.question, q.id).toMatch(cyrillic);
      expect(q.ru!.explanation, q.id).toMatch(cyrillic);
    }
    const flags = GAME_IDS.flatMap((g) => ARCHIVE_RU[g].filter((r) => r[2] === null).map((r) => r[1]));
    expect(flags).toEqual(ARCHIVE.filter((q) => q.format === "truefalse").map((q) => q.options[q.answer]));
  });
  it("covers every character and realm with lists of the same length", () => {
    for (const c of CHARACTERS) {
      const r = localCharacter(c, "ru");
      expect(r.bio, c.id).toMatch(cyrillic);
      for (const k of ["abilities", "weapons", "relations", "history", "facts"] as const) expect(r[k].length, `${c.id} ${k}`).toBe(c[k].length);
    }
    for (const x of REALMS) { const r = localRealm(x, "ru"); expect(r.text, x.id).toMatch(cyrillic); expect(r.facts.length, x.id).toBe(x.facts.length); }
  });
});

it("includes every requested character and realm", () => {
  expect(CHARACTERS.map((c) => c.id)).toEqual(["kratos", "atreus", "freya", "mimir", "thor", "odin", "baldur", "zeus", "ares", "athena", "heimdall"]);
  expect(REALMS).toHaveLength(14);
  expect(new Set(CHARACTERS.map((c) => c.relic)).size).toBe(CHARACTERS.length);
});

it("grounds every game with enough facts for a batch", () => {
  for (const g of GAME_IDS) for (const l of ["en", "ru"] as const) expect(FACTS[l][g].length, `${l} ${g}`).toBeGreaterThanOrEqual(12);
});
