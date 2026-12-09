import { describe, expect, it } from "vitest";
import { parseInline } from "@/core/model/rich";
import { mustGlue } from "@/core/text/glue";
import { layoutText, type TextStyle } from "@/core/text/layout";
import { ApproxMeasurer } from "@/core/text/measure";

const m = new ApproxMeasurer();
const style: TextStyle = {
  family: "Inter",
  weight: 400,
  italic: false,
  size: 32,
  lineHeight: 1.4,
  tracking: 0,
  uppercase: false,
  bullet: "•",
};
const para = (t: string) => [{ runs: parseInline(t) }];
const lineText = (l: { runs: { text: string }[] }) => l.runs.map((r) => r.text).join("");

describe("glue rules", () => {
  it("keeps short prepositions with the next word", () => {
    expect(mustGlue("в", "Москве")).toBe(true);
    expect(mustGlue("на", "рынке")).toBe(true);
    expect(mustGlue("of", "the")).toBe(true);
    expect(mustGlue("рынке", "есть")).toBe(false);
  });
  it("keeps numbers with units and dashes with the previous word", () => {
    expect(mustGlue("38", "%")).toBe(true);
    expect(mustGlue("2,4", "млн")).toBe(true);
    expect(mustGlue("слово", "— тире")).toBe(true);
    expect(mustGlue("А.", "Пушкин")).toBe(true);
  });
});

describe("layoutText", () => {
  it("never produces a line wider than the box", () => {
    const text =
      "Стоимость привлечения клиента увеличилась в 1,6 раза из-за роста цен на рекламу в поисковых системах и социальных сетях";
    for (const w of [200, 320, 480, 760, 1200]) {
      const l = layoutText(m, para(text), style, { w, h: 2000 });
      for (const line of l.lines) expect(line.width).toBeLessThanOrEqual(w + 0.5);
      expect(l.wordOverflow).toBe(false);
    }
  });

  it("does not split words and keeps every word", () => {
    const text = "Персонализация рекомендаций увеличивает средний чек";
    const l = layoutText(m, para(text), style, { w: 360, h: 2000 });
    const words = l.lines.flatMap((ln) => lineText(ln).split(" ")).filter(Boolean);
    expect(words.join(" ")).toBe(text);
  });

  it("never ends a line with a short preposition", () => {
    const text = "Мы открываем пункты выдачи в Москве и на юге страны к концу года с партнёрами";
    for (const w of [260, 300, 340, 400, 460, 520]) {
      const l = layoutText(m, para(text), style, { w, h: 2000 });
      for (const line of l.lines.slice(0, -1)) {
        const last = lineText(line).trim().split(" ").pop()!;
        expect(["в", "и", "на", "к", "с"]).not.toContain(last);
      }
    }
  });

  it("flags a single word wider than the box", () => {
    const l = layoutText(m, para("Сверхдлинноесловобезпробелов"), style, { w: 120, h: 500 });
    expect(l.wordOverflow).toBe(true);
    expect(l.overflow).toBe(true);
  });

  it("reports vertical overflow and respects hard breaks and lists", () => {
    const paragraphs = [
      { runs: [{ text: "Первый пункт" }], list: "bullet" as const },
      { runs: [{ text: "Второй\nс переносом" }], list: "bullet" as const },
    ];
    const l = layoutText(m, paragraphs, style, { w: 800, h: 60 });
    expect(l.lines.length).toBe(3);
    expect(l.lines[0].marker).toBe("•");
    expect(l.overflow).toBe(true);
  });

  it("keeps bold runs", () => {
    const l = layoutText(m, para("Рост **38%** за год"), style, { w: 1000, h: 200 });
    expect(l.lines[0].runs.some((r) => r.bold && r.text.includes("38%"))).toBe(true);
  });
});

describe("compound words", () => {
  it("may break after the hyphen of a compound word, never inside a word", () => {
    const l = layoutText(m, para("онлайн-направления"), style, { w: 220, h: 1000 });
    expect(l.wordOverflow).toBe(false);
    expect(l.lines.map(lineText)).toEqual(["онлайн-", "направления"]);
    const wide = layoutText(m, para("онлайн-направления"), style, { w: 2000, h: 1000 });
    expect(wide.lines.map(lineText)).toEqual(["онлайн-направления"]);
  });
});
