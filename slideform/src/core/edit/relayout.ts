import { runsToInline } from "../model/rich";
import type { Deck, LayoutId, Slide, SlideElement, TextElement } from "../model/types";
import { fitSlide, type FitCtx, type FitNote } from "../overflow/fit";
import { getStyle } from "../styles/builtin";
import type { Style } from "../styles/types";
import type { Measurer } from "../text/measure";

const sameText = (a: TextElement, b: TextElement) =>
  a.paragraphs.map((p) => p.runs.map((r) => r.text).join("")).join("\n") ===
  b.paragraphs.map((p) => p.runs.map((r) => r.text).join("")).join("\n");

const inlineOf = (el: TextElement) => el.paragraphs.map((p) => runsToInline(p.runs)).join("\n");

/**
 * Carries the user's manual work over to freshly laid-out elements:
 * - free elements (no slot: inserted by hand) are kept as they are;
 * - locked elements (moved or resized by hand) keep their frame and font size;
 * - rich formatting that the semantic content cannot express (underline, colour,
 *   numbered lists) is kept when the text itself did not change.
 */
export function mergeManual(prev: SlideElement[], next: SlideElement[], slideId = "s"): SlideElement[] {
  // Stable ids for decor too, so that re-layout animates instead of re-mounting.
  let decor = 0;
  next = next.map((el) => (el.decor ? { ...el, id: `${slideId}~d${decor++}` } : el));
  const bySlot = new Map(prev.filter((e) => e.slot && !e.decor).map((e) => [e.slot!, e]));
  const merged = next.map((el) => {
    const old = el.slot ? bySlot.get(el.slot) : undefined;
    if (!old || old.kind !== el.kind) return el;
    let out: SlideElement = { ...el, id: old.id };
    if (old.kind === "text" && out.kind === "text") {
      if (sameText(old, out) || inlineOf(old) === inlineOf(out)) out = { ...out, paragraphs: old.paragraphs };
      if (old.color) out = { ...out, color: old.color };
      if (old.align && old.locked) out = { ...out, align: old.align };
    }
    if (old.locked) {
      out = { ...out, frame: old.frame, locked: true };
      if ("fontScale" in old && "fontScale" in out)
        out = { ...out, fontScale: old.fontScale } as SlideElement;
    }
    return out;
  });
  const free = prev.filter((e) => !e.slot);
  return [...merged, ...free];
}

export type RelayoutResult = { slides: Slide[]; notes: FitNote[] };

/**
 * Re-runs layout + overflow control for one slide (after a layout, style or content change).
 * May return several slides when material has to move to a continuation slide.
 */
export function relayoutSlide(
  slide: Slide,
  ctx: Omit<FitCtx, "index" | "total"> & { index: number; total: number },
  layoutId: LayoutId = slide.layoutId,
): RelayoutResult {
  if (layoutId === "freeform") return { slides: [slide], notes: [] };
  const fitted = fitSlide(
    { id: slide.id, layoutId, content: slide.content, density: undefined, notes: slide.notes },
    ctx,
  );
  const slides = fitted.map((f, i) => {
    const base: Slide = { ...f.slide, background: slide.background };
    if (i === 0)
      return {
        ...base,
        continuationOf: slide.continuationOf,
        elements: mergeManual(slide.elements, f.slide.elements, slide.id),
      };
    return base;
  });
  return { slides, notes: Array.from(new Set(fitted.flatMap((f) => f.notes))) };
}

/** Re-lays out every slide of the deck (style change, page numbers after insertions). */
export function relayoutDeck(deck: Deck, m: Measurer, style: Style = getStyle(deck.styleId)): Deck {
  const base = { style, m, deckTitle: deck.title, language: deck.language };
  const pass = (slides: Slide[]) => {
    const out: Slide[] = [];
    for (const s of slides)
      out.push(...relayoutSlide(s, { ...base, index: out.length, total: slides.length }, s.layoutId).slides);
    return out;
  };
  let slides = pass(deck.slides);
  if (slides.length !== deck.slides.length) slides = pass(slides);
  return { ...deck, slides };
}
