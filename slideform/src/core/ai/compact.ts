import type { Deck, Paragraph, SlideElement } from "../model/types";
import type { EditRequest } from "./contract";

/** Text of a paragraph list, one paragraph per line. */
export function paragraphsText(paragraphs: Paragraph[]): string {
  return paragraphs.map((p) => p.runs.map((r) => r.text).join("")).join("\n");
}

/** Text elements of a slide with their plain text (what the model may edit). */
export function textOf(elements: SlideElement[]): { id: string; text: string }[] {
  return elements.flatMap((el) =>
    el.kind === "text" ? [{ id: el.id, text: paragraphsText(el.paragraphs) }] : [],
  );
}

/**
 * Semantic, geometry-free view of a deck for /api/edit (SPEC 9.4).
 * Only content leaves the browser: no frames, styles or internal state.
 */
export function compactDeck(deck: Deck): EditRequest["deck"] {
  return {
    slides: deck.slides.map((s) => ({
      id: s.id,
      layoutId: s.layoutId,
      content: s.content,
      textElements: textOf(s.elements),
    })),
  };
}

/** Element ids that the "element" scope may target: text blocks among the selection. */
export function textTargets(selection: string[], elements: SlideElement[]): string[] {
  const text = new Set(elements.filter((e) => e.kind === "text").map((e) => e.id));
  return selection.filter((id) => text.has(id));
}
