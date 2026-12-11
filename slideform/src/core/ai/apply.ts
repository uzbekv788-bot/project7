import type { Deck, LayoutId, Paragraph, Slide, SlideContent, SlideElement } from "../model/types";
import { uid } from "../model/ids";
import { relayoutDeck } from "../edit/relayout";
import { writeSlot } from "../edit/sync";
import { fitDeck } from "../overflow/fit";
import { getStyle, listStyles } from "../styles/builtin";
import type { Measurer } from "../text/measure";
import type { EditOp } from "./contract";

/**
 * Applies AI edit operations to a COPY of the deck (SPEC 9.4). The input is never mutated.
 * Operations that refer to unknown ids are skipped and reported, never thrown.
 * Layout, overflow control and page numbers are recomputed for the whole deck at the end.
 */
export type ApplyResult = { deck: Deck; applied: number; skipped: string[] };

function findSlide(deck: Deck, id: string): Slide | undefined {
  return deck.slides.find((s) => s.id === id);
}

function findElement(deck: Deck, id: string): { slide: Slide; el: SlideElement } | undefined {
  for (const slide of deck.slides) {
    const el = slide.elements.find((e) => e.id === id);
    if (el) return { slide, el };
  }
  return undefined;
}

function toParagraphs(texts: string[], previous: Paragraph[]): Paragraph[] {
  return texts.map((text, i) => {
    const prev = previous[i];
    return {
      runs: [{ text }],
      ...(prev?.list ? { list: prev.list } : {}),
      ...(prev?.level ? { level: prev.level } : {}),
    };
  });
}

/** Returns true when the operation was applied. */
function applyOne(deck: Deck, op: EditOp, m: Measurer): boolean {
  switch (op.op) {
    case "update_text": {
      const found = findElement(deck, op.elementId);
      if (!found || found.el.kind !== "text") return false;
      found.el.paragraphs = toParagraphs(op.paragraphs, found.el.paragraphs);
      writeSlot(found.slide.content, found.el);
      return true;
    }
    case "replace_slide_content": {
      const slide = findSlide(deck, op.slideId);
      if (!slide) return false;
      slide.content = op.content as SlideContent;
      if (op.layoutId) slide.layoutId = op.layoutId;
      return true;
    }
    case "insert_slide": {
      const at = op.afterSlideId === null ? 0 : deck.slides.findIndex((s) => s.id === op.afterSlideId) + 1;
      if (op.afterSlideId !== null && at === 0) return false;
      const style = getStyle(deck.styleId);
      const fitted = fitDeck([{ layoutId: op.layoutId as LayoutId, content: op.content as SlideContent }], {
        style,
        m,
        deckTitle: deck.title,
        language: deck.language,
      });
      deck.slides.splice(at, 0, ...fitted.map((f) => f.slide));
      return true;
    }
    case "delete_slide": {
      const i = deck.slides.findIndex((s) => s.id === op.slideId);
      if (i === -1 || deck.slides.length <= 1) return false;
      deck.slides.splice(i, 1);
      return true;
    }
    case "move_slide": {
      const from = deck.slides.findIndex((s) => s.id === op.slideId);
      if (from === -1) return false;
      const [slide] = deck.slides.splice(from, 1);
      const to = Math.max(0, Math.min(op.toIndex, deck.slides.length));
      deck.slides.splice(to, 0, slide!);
      return true;
    }
    case "convert_element": {
      const found = findElement(deck, op.elementId);
      if (!found) return false;
      const payload = (op.data as Record<string, unknown>)[op.to];
      if (payload === undefined) return false;
      // The converted block becomes the slide's content; the slide switches to the matching layout.
      (found.slide.content as Record<string, unknown>)[op.to] = payload;
      found.slide.layoutId = op.to;
      return true;
    }
    case "set_style": {
      if (!listStyles().some((s) => s.id === op.styleId)) return false;
      deck.styleId = op.styleId;
      return true;
    }
  }
}

export function applyEditOps(deck: Deck, ops: EditOp[], m: Measurer): ApplyResult {
  const next = structuredClone(deck);
  const skipped: string[] = [];
  let applied = 0;
  for (const op of ops) {
    if (applyOne(next, op, m)) applied++;
    else skipped.push(op.op);
  }
  // Fresh ids for slides created by insert_slide are assigned by fitDeck; keep the list unique.
  const seen = new Set<string>();
  for (const s of next.slides) {
    if (seen.has(s.id)) s.id = uid("slide");
    seen.add(s.id);
  }
  const laid = relayoutDeck(next, m, getStyle(next.styleId));
  return { deck: laid, applied, skipped };
}

/** The style the deck will have after the operations (for font loading before layout). */
export function styleAfter(deck: Deck, ops: EditOp[]): string {
  let style = deck.styleId;
  for (const op of ops)
    if (op.op === "set_style" && listStyles().some((s) => s.id === op.styleId)) style = op.styleId;
  return style;
}
