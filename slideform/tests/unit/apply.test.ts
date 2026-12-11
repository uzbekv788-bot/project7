import { describe, expect, it } from "vitest";
import { applyEditOps, styleAfter } from "@/core/ai/apply";
import { demoDeck } from "@/core/demo/decks";
import { fitDeck } from "@/core/overflow/fit";
import { getStyle } from "@/core/styles/builtin";
import { ApproxMeasurer } from "@/core/text/measure";
import type { Deck, SlideElement } from "@/core/model/types";
import type { EditOp } from "@/core/ai/contract";

const m = new ApproxMeasurer();

function makeDeck(): Deck {
  const d = demoDeck("ru");
  const style = getStyle("editorial");
  const fitted = fitDeck(d.slides, { style, m, deckTitle: d.title, language: "ru" });
  return {
    id: "deck_t",
    title: d.title,
    createdAt: 0,
    updatedAt: 0,
    styleId: "editorial",
    language: "ru",
    version: 1,
    slides: fitted.map((f) => f.slide),
  } as Deck;
}

const deck = makeDeck();
const firstText = deck.slides
  .flatMap((s) => s.elements)
  .find((e): e is SlideElement & { kind: "text" } => e.kind === "text")!;
const textSlide = deck.slides.find((s) => s.elements.some((e) => e.id === firstText.id))!;

describe("applyEditOps", () => {
  it("never mutates the input deck", () => {
    const before = JSON.stringify(deck);
    applyEditOps(deck, [{ op: "delete_slide", slideId: deck.slides[0]!.id }], m);
    expect(JSON.stringify(deck)).toBe(before);
  });

  it("update_text replaces the paragraphs of the text element", () => {
    const { deck: out, applied } = applyEditOps(
      deck,
      [{ op: "update_text", elementId: firstText.id, paragraphs: ["Новый текст блока"] }],
      m,
    );
    expect(applied).toBe(1);
    const el = out.slides.flatMap((s) => s.elements).find((e) => e.id === firstText.id);
    expect(el && el.kind === "text" ? el.paragraphs.map((p) => p.runs[0]!.text) : []).toEqual([
      "Новый текст блока",
    ]);
  });

  it("insert_slide adds a slide right after the target", () => {
    const { deck: out, applied } = applyEditOps(
      deck,
      [
        {
          op: "insert_slide",
          afterSlideId: deck.slides[0]!.id,
          layoutId: "title-body",
          content: { title: "Вставленный", bullets: ["Пункт"] },
        },
      ],
      m,
    );
    expect(applied).toBe(1);
    expect(out.slides.length).toBe(deck.slides.length + 1);
    expect(out.slides[1]!.content.title).toBe("Вставленный");
  });

  it("delete_slide and move_slide change order as requested", () => {
    const [a, b, c] = deck.slides;
    const { deck: out } = applyEditOps(
      deck,
      [
        { op: "move_slide", slideId: a!.id, toIndex: 2 },
        { op: "delete_slide", slideId: b!.id },
      ],
      m,
    );
    expect(out.slides.map((s) => s.id)).not.toContain(b!.id);
    expect(out.slides.map((s) => s.id).indexOf(a!.id)).toBeGreaterThan(
      out.slides.map((s) => s.id).indexOf(c!.id),
    );
  });

  it("set_style switches the deck style and relays out", () => {
    const { deck: out, applied } = applyEditOps(deck, [{ op: "set_style", styleId: "swiss" }], m);
    expect(applied).toBe(1);
    expect(out.styleId).toBe("swiss");
    expect(styleAfter(deck, [{ op: "set_style", styleId: "noir" }])).toBe("noir");
  });

  it("reports operations with unknown ids as skipped instead of throwing", () => {
    const ops: EditOp[] = [
      { op: "update_text", elementId: "nope", paragraphs: ["x"] },
      { op: "delete_slide", slideId: "missing" },
      { op: "set_style", styleId: "unknown-style" },
    ];
    const { applied, skipped, deck: out } = applyEditOps(deck, ops, m);
    expect(applied).toBe(0);
    expect(skipped).toEqual(["update_text", "delete_slide", "set_style"]);
    expect(out.slides.length).toBe(deck.slides.length);
  });

  it("convert_element turns a text block into a chart on a chart layout", () => {
    const { deck: out, applied } = applyEditOps(
      deck,
      [
        {
          op: "convert_element",
          elementId: firstText.id,
          to: "chart",
          data: {
            chart: { type: "column", categories: ["А", "Б"], series: [{ name: "S", values: [1, 2] }] },
          },
        },
      ],
      m,
    );
    expect(applied).toBe(1);
    const s = out.slides.find((x) => x.id === textSlide.id)!;
    expect(s.layoutId).toBe("chart");
    expect(s.content.chart?.categories).toEqual(["А", "Б"]);
  });
});
