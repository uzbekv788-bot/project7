import { describe, expect, it } from "vitest";
import { GenerateRequestSchema, EditRequestSchema, EditOpSchema, StyleSpecSchema } from "@/core/ai/contract";
import { mockOutline, mockSlide, mockEdit, mockStyle } from "@/core/ai/mock";
import { SlideContentSchema } from "@/core/model/schema";
import { candidates } from "@/core/ai/router";
import { z } from "zod";

const TEXT =
  "Выручка выросла на 42 процента в третьем квартале. Новые клиенты приходят из партнёрского канала. " +
  "Затраты на привлечение снизились. Команда расширилась до 30 человек. Продукт получил три новых интеграции. " +
  "Retention вырос до 88 процентов. Мы планируем выход на два новых рынка в 2027 году.";

function req(count: number, mode: "preserve" | "rewrite" = "preserve", language: "ru" | "en" = "ru") {
  return GenerateRequestSchema.parse({
    source: { kind: "text", text: TEXT },
    mode,
    slideCount: count,
    styleId: "editorial",
    language,
  });
}

describe("mock generation", () => {
  it("is deterministic for the same input", () => {
    expect(mockOutline(req(7))).toEqual(mockOutline(req(7)));
  });

  it.each([3, 8, 20])("plans exactly %i slides with title first and closing last", (n) => {
    const { items } = mockOutline(req(n));
    expect(items).toHaveLength(n);
    expect(items[0]!.layoutHint).toBe("title");
    expect(items[n - 1]!.layoutHint).toBe("closing");
    items.forEach((it, i) => expect(it.index).toBe(i));
  });

  it("produces slide content that passes the schema for every planned layout", () => {
    for (const lang of ["ru", "en"] as const) {
      const r = req(20, "preserve", lang);
      for (const item of mockOutline(r).items) {
        const content = mockSlide(item, r);
        expect(SlideContentSchema.safeParse(content).success).toBe(true);
      }
    }
  });

  it("rewrite mode shortens key points", () => {
    const preserve = mockOutline(req(4, "preserve")).items[1]!.keyPoints[0]!;
    const rewrite = mockOutline(req(4, "rewrite")).items[1]!.keyPoints[0]!;
    expect(rewrite.length).toBeLessThanOrEqual(preserve.length);
  });
});

describe("mock edit", () => {
  const deck = {
    slides: [
      {
        id: "s1",
        layoutId: "title-body" as const,
        content: { title: "A", bullets: ["Первый пункт длинный текст для проверки сокращения"] },
        textElements: [
          { id: "e1", text: "Первый пункт длинный текст для проверки сокращения " + "слово ".repeat(12) },
        ],
      },
      {
        id: "s2",
        layoutId: "closing" as const,
        content: { title: "B" },
        textElements: [{ id: "e2", text: "Итог" }],
      },
    ],
  };

  function edit(command: string, scope: "element" | "slide" | "deck", targetIds: string[]) {
    return EditRequestSchema.parse({ scope, command, targetIds, deck, language: "ru", provider: "auto" });
  }

  it("shortens a text element with update_text", () => {
    const { ops } = mockEdit(edit("сократи", "element", ["e1"]));
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ op: "update_text", elementId: "e1" });
  });

  it("converts a text element to a chart", () => {
    const { ops } = mockEdit(edit("преврати в график", "element", ["e1"]));
    expect(ops[0]).toMatchObject({ op: "convert_element", to: "chart" });
  });

  it("inserts a slide after the target", () => {
    const { ops } = mockEdit(edit("добавь слайд", "deck", ["s1"]));
    expect(ops[0]).toMatchObject({ op: "insert_slide", afterSlideId: "s1" });
  });

  it("deletes the last slide on a deck-level delete command", () => {
    const { ops } = mockEdit(edit("удали последний слайд", "deck", []));
    expect(ops).toEqual([{ op: "delete_slide", slideId: "s2" }]);
  });

  it("returns no ops for an unrecognised command", () => {
    const { ops, summary } = mockEdit(edit("сделай что-нибудь", "slide", ["s1"]));
    expect(ops).toEqual([]);
    expect(summary).toMatch(/не распознана/);
  });

  it("every produced op validates against EditOpSchema", () => {
    const cmds = ["сократи", "переведи", "добавь слайд", "в график", "в таблицу", "удали"];
    for (const c of cmds) {
      for (const [scope, ids] of [
        ["element", ["e1"]],
        ["slide", ["s1"]],
        ["deck", ["s1", "s2"]],
      ] as const) {
        for (const op of mockEdit(edit(c, scope, [...ids])).ops) {
          expect(EditOpSchema.safeParse(op).success).toBe(true);
        }
      }
    }
  });
});

describe("mock style and routing", () => {
  it("returns a valid StyleSpec, deterministic per prompt", () => {
    const a = mockStyle("тёплый бумажный стиль для эссе", "ru");
    expect(StyleSpecSchema.safeParse(a).success).toBe(true);
    expect(mockStyle("тёплый бумажный стиль для эссе", "ru")).toEqual(a);
  });

  it("uses noir as base for a dark prompt", () => {
    expect(mockStyle("тёмный стиль", "ru").baseStyleId).toBe("noir");
  });

  it("edit prefers Groq and generation prefers Gemini; a manual choice goes first", () => {
    expect(candidates("edit", "auto")[0]).toBe("groq");
    expect(candidates("generate", "auto")[0]).toBe("gemini");
    expect(candidates("generate", "groq")).toEqual(["groq", "gemini"]);
    expect(z.string().safeParse("x").success).toBe(true);
  });
});
