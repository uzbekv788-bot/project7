import { describe, expect, it } from "vitest";
import { LAYOUT_ORDER, SAMPLE_EN, SAMPLE_RU, STRESS_RU, demoDeck } from "@/core/demo/decks";
import { fitDeck, fitSlide, overflowingElements } from "@/core/overflow/fit";
import { BUILTIN_STYLES } from "@/core/styles/builtin";
import { ApproxMeasurer } from "@/core/text/measure";
import { SLIDE_H, SLIDE_W } from "@/core/model/types";

const m = new ApproxMeasurer();

describe("layouts × styles", () => {
  for (const style of BUILTIN_STYLES) {
    for (const [name, sample] of [
      ["ru", SAMPLE_RU],
      ["en", SAMPLE_EN],
    ] as const) {
      it(`${style.id}/${name}: every layout fits without overflow`, () => {
        LAYOUT_ORDER.forEach((layoutId, index) => {
          const fitted = fitSlide(
            { layoutId, content: sample[layoutId] },
            { style, m, deckTitle: "Deck", index, total: 16, language: name },
          );
          for (const f of fitted) {
            expect(overflowingElements(f.slide.elements, style, m)).toEqual([]);
            expect(f.notes).not.toContain("overflow");
            for (const el of f.slide.elements) {
              expect(el.frame.x).toBeGreaterThanOrEqual(-1);
              expect(el.frame.y).toBeGreaterThanOrEqual(-1);
              expect(el.frame.x + el.frame.w).toBeLessThanOrEqual(SLIDE_W + 1);
              expect(el.frame.y + el.frame.h).toBeLessThanOrEqual(SLIDE_H + 1);
            }
          }
        });
      });
    }
  }
});

describe("overflow cascade", () => {
  for (const style of BUILTIN_STYLES) {
    it(`${style.id}: stress content is split or relaid out, nothing overflows or gets lost`, () => {
      for (const [layoutId, content] of Object.entries(STRESS_RU)) {
        const fitted = fitSlide(
          { layoutId: layoutId as never, content: content! },
          { style, m, deckTitle: "Deck", index: 2, total: 10 },
        );
        for (const f of fitted) expect(overflowingElements(f.slide.elements, style, m)).toEqual([]);
        // Nothing is dropped: every bullet / row / step survives across continuation slides.
        const all = JSON.stringify(fitted.map((f) => f.slide.content));
        for (const b of content!.bullets ?? []) expect(all).toContain(b.slice(0, 30));
        for (const r of content!.table?.rows ?? []) expect(all).toContain(r[0]);
        for (const s of content!.steps ?? []) expect(all).toContain(s.title);
      }
    });
  }

  it("splits long lists into balanced continuation slides", () => {
    const style = BUILTIN_STYLES[0];
    const bullets = Array.from(
      { length: 16 },
      (_, i) =>
        `Пункт номер ${i + 1}: достаточно длинное описание, чтобы занять почти всю ширину слайда и не одну строку текста`,
    );
    const fitted = fitSlide(
      { layoutId: "title-body", content: { title: "Длинный список", bullets } },
      { style, m, deckTitle: "D", index: 0, total: 1 },
    );
    expect(fitted.length).toBeGreaterThan(1);
    expect(fitted[1].slide.continuationOf).toBe(fitted[0].slide.id);
    expect(fitted[1].slide.content.title).toContain("(продолжение)");
    const counts = fitted.map((f) => f.slide.content.bullets?.length ?? 0);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(16);
    expect(Math.min(...counts)).toBeGreaterThan(1);
  });

  it("fits the demo deck and renumbers pages", () => {
    const d = demoDeck("ru");
    const fitted = fitDeck(d.slides, { style: BUILTIN_STYLES[1], m, deckTitle: d.title, language: "ru" });
    expect(fitted.length).toBe(d.slides.length);
    for (const f of fitted) expect(overflowingElements(f.slide.elements, BUILTIN_STYLES[1], m)).toEqual([]);
  });
});
