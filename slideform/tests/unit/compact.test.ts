import { describe, expect, it } from "vitest";
import { compactDeck, paragraphsText, textTargets } from "@/core/ai/compact";
import type { Deck, SlideElement } from "@/core/model/types";

const text: SlideElement = {
  id: "e1",
  kind: "text",
  role: "body",
  frame: { x: 0, y: 0, w: 100, h: 100 },
  fontScale: 1,
  paragraphs: [
    { runs: [{ text: "Выручка " }, { text: "выросла", bold: true }] },
    { runs: [{ text: "Клиенты" }] },
  ],
} as SlideElement;

const image = { id: "e2", kind: "image", frame: { x: 0, y: 0, w: 1, h: 1 } } as unknown as SlideElement;

const deck = {
  id: "d",
  title: "T",
  createdAt: 0,
  updatedAt: 0,
  styleId: "editorial",
  language: "ru",
  version: 1,
  slides: [
    {
      id: "s1",
      layoutId: "title-body",
      density: "comfortable",
      content: { title: "Заголовок" },
      elements: [text, image],
    },
  ],
} as unknown as Deck;

describe("compact deck", () => {
  it("joins runs and paragraphs into plain text", () => {
    expect(paragraphsText(text.kind === "text" ? text.paragraphs : [])).toBe("Выручка выросла\nКлиенты");
  });

  it("keeps only semantic content and text elements, no geometry", () => {
    const c = compactDeck(deck);
    expect(c.slides[0]).toEqual({
      id: "s1",
      layoutId: "title-body",
      content: { title: "Заголовок" },
      textElements: [{ id: "e1", text: "Выручка выросла\nКлиенты" }],
    });
    expect(JSON.stringify(c)).not.toContain("frame");
  });

  it("targets only text elements from the selection", () => {
    expect(textTargets(["e1", "e2", "missing"], deck.slides[0]!.elements)).toEqual(["e1"]);
  });
});
