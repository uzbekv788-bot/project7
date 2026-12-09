import type { Draft } from "immer";
import { uid } from "../model/ids";
import type { Deck, Frame, Slide, SlideContent, SlideElement } from "../model/types";
import { elementFits } from "../overflow/fit";
import type { Style } from "../styles/types";
import type { Measurer } from "../text/measure";
import { writeSlot } from "./sync";

type D = Draft<Deck>;

export function slideOf(d: D | Deck, slideId: string): Slide | undefined {
  return (d.slides as Slide[]).find((s) => s.id === slideId);
}

export function elementOf(d: D | Deck, slideId: string, elId: string): SlideElement | undefined {
  return slideOf(d, slideId)?.elements.find((e) => e.id === elId);
}

/** Mutates one element and mirrors the change into the slide's semantic content. */
export function updateElement(d: D, slideId: string, elId: string, fn: (el: Draft<SlideElement>) => void) {
  const slide = d.slides.find((s) => s.id === slideId);
  const el = slide?.elements.find((e) => e.id === elId);
  if (!slide || !el) return;
  fn(el);
  writeSlot(slide.content as SlideContent, el as SlideElement);
}

/** Applies frames from a drag/resize gesture; slotted elements become locked. */
export function setFrames(d: D, slideId: string, frames: Record<string, Frame>) {
  const slide = d.slides.find((s) => s.id === slideId);
  if (!slide) return;
  for (const el of slide.elements) {
    const f = frames[el.id];
    if (!f) continue;
    el.frame = roundFrame(f);
    if (el.slot) el.locked = true;
  }
}

export function roundFrame(f: Frame): Frame {
  const r = (v: number) => Math.round(v * 10) / 10;
  return {
    x: r(f.x),
    y: r(f.y),
    w: Math.max(8, r(f.w)),
    h: Math.max(8, r(f.h)),
    ...(f.rotation ? { rotation: f.rotation } : {}),
  };
}

/** Removes the content behind a slotted element, so that a re-layout does not bring it back. */
function clearSlot(content: Draft<SlideContent>, el: SlideElement) {
  const s = el.slot;
  if (!s) return;
  const simple = [
    "title",
    "subtitle",
    "eyebrow",
    "footer",
    "takeaway",
    "table",
    "chart",
    "diagram",
    "image",
  ] as const;
  if ((simple as readonly string[]).includes(s)) {
    delete content[s as (typeof simple)[number]];
    return;
  }
  if (s === "body") {
    delete content.text;
    delete content.bullets;
  } else if (s === "quote") delete content.quote;
  else if (s === "quote-author" && content.quote) delete content.quote.author;
  else if (s === "quote-role" && content.quote) delete content.quote.role;
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^col-(\d+)-(heading|body)$/)) && content.columns?.[+m[1]]) {
    const col = content.columns[+m[1]];
    if (m[2] === "heading") delete col.heading;
    else {
      delete col.text;
      delete col.bullets;
    }
  } else if ((m = s.match(/^metric-(\d+)-note$/)) && content.metrics?.[+m[1]])
    delete content.metrics[+m[1]].note;
  else if ((m = s.match(/^step-(\d+)-(text|date)$/)) && content.steps?.[+m[1]])
    delete content.steps[+m[1]][m[2] as "text" | "date"];
}

export function deleteElements(d: D, slideId: string, ids: string[]) {
  const slide = d.slides.find((s) => s.id === slideId);
  if (!slide) return;
  for (const el of slide.elements)
    if (ids.includes(el.id)) clearSlot(slide.content as SlideContent, el as SlideElement);
  slide.elements = slide.elements.filter((e) => !ids.includes(e.id));
}

/** Copies elements as free (unslotted) elements; returns the new ids. */
export function cloneElements(els: SlideElement[], offset = 32): SlideElement[] {
  return els.map((el) => {
    const c = structuredClone(el) as SlideElement;
    c.id = uid("el");
    delete c.slot;
    delete c.locked;
    delete c.decor;
    c.frame = { ...c.frame, x: c.frame.x + offset, y: c.frame.y + offset };
    return c;
  });
}

export function insertElements(d: D, slideId: string, els: SlideElement[]) {
  const slide = d.slides.find((s) => s.id === slideId);
  if (!slide) return;
  slide.elements.push(...(els as Draft<SlideElement>[]));
}

export type ZMove = "forward" | "backward" | "front" | "back";

export function reorderElements(d: D, slideId: string, ids: string[], move: ZMove) {
  const slide = d.slides.find((s) => s.id === slideId);
  if (!slide) return;
  const els = slide.elements as SlideElement[];
  const sel = els.filter((e) => ids.includes(e.id));
  const rest = els.filter((e) => !ids.includes(e.id));
  let out: SlideElement[];
  if (move === "front") out = [...rest, ...sel];
  else if (move === "back") out = [...sel, ...rest];
  else {
    out = [...els];
    const order = move === "forward" ? [...out.keys()].reverse() : [...out.keys()];
    for (const i of order) {
      if (!ids.includes(out[i].id)) continue;
      const j = move === "forward" ? i + 1 : i - 1;
      if (j < 0 || j >= out.length || ids.includes(out[j].id)) continue;
      [out[i], out[j]] = [out[j], out[i]];
    }
  }
  slide.elements = out as Draft<SlideElement>[];
}

/** Shrinks an edited element's font until it fits (down to the style minimum). Returns false if it still overflows. */
export function fitElementScale(el: SlideElement, style: Style, m: Measurer): number | null {
  if (el.kind !== "text" && el.kind !== "table" && el.kind !== "diagram") return null;
  if (elementFits(el, style, m)) return null;
  const min = el.kind === "text" && el.role === "metric" ? 0.5 : style.minFontScale;
  let k = el.fontScale;
  while (k > min && !elementFits(el, style, m, k)) k = Math.round((k - 0.02) * 1000) / 1000;
  return Math.max(k, min);
}

export function insertSlides(d: D, index: number, slides: Slide[]) {
  d.slides.splice(index, 0, ...(slides as Draft<Slide>[]));
}

export function cloneSlide(s: Slide): Slide {
  const c = structuredClone(s);
  c.id = uid("sl");
  c.elements = c.elements.map((e) => ({
    ...e,
    id: e.decor ? `${c.id}~${e.id.split("~")[1] ?? uid("d")}` : uid("el"),
  }));
  delete c.continuationOf;
  return c;
}

export function deleteSlides(d: D, ids: string[]) {
  d.slides = d.slides.filter((s) => !ids.includes(s.id));
}

export function moveSlide(d: D, from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= d.slides.length || to >= d.slides.length) return;
  const [s] = d.slides.splice(from, 1);
  d.slides.splice(to, 0, s);
}

/** Replaces one slide by one or more slides (re-layout result). */
export function replaceSlide(d: D, slideId: string, slides: Slide[]) {
  const i = d.slides.findIndex((s) => s.id === slideId);
  if (i < 0) return;
  d.slides.splice(i, 1, ...(slides as Draft<Slide>[]));
}
