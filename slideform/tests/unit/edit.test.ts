import { produce } from "immer";
import { describe, expect, it } from "vitest";
import { SAMPLE_RU } from "@/core/demo/decks";
import { adaptContent } from "@/core/edit/adapt";
import {
  cloneElements,
  deleteElements,
  moveSlide,
  reorderElements,
  setFrames,
  updateElement,
} from "@/core/edit/ops";
import { relayoutDeck, relayoutSlide } from "@/core/edit/relayout";
import { writeSlot } from "@/core/edit/sync";
import { templateContent } from "@/core/edit/templates";
import { LAYOUTS } from "@/core/layout/layouts";
import { parseInline } from "@/core/model/rich";
import type { Deck, LayoutId, Slide, TextElement } from "@/core/model/types";
import { fitSlide, overflowingElements } from "@/core/overflow/fit";
import { getStyle } from "@/core/styles/builtin";
import { ApproxMeasurer } from "@/core/text/measure";

const m = new ApproxMeasurer();
const style = getStyle("editorial");
const ctx = { style, m, deckTitle: "Deck", language: "ru", index: 0, total: 1 };

function slide(layoutId: LayoutId): Slide {
  return fitSlide(
    { layoutId, content: structuredClone(SAMPLE_RU[layoutId as keyof typeof SAMPLE_RU]) },
    ctx,
  )[0].slide;
}

function deckOf(...slides: Slide[]): Deck {
  return {
    id: "d",
    title: "Deck",
    createdAt: 0,
    updatedAt: 0,
    styleId: "editorial",
    language: "ru",
    slides,
    version: 1,
  };
}

const text = (s: Slide, slot: string) => s.elements.find((e) => e.slot === slot) as TextElement;

describe("slot sync", () => {
  it("writes edited title and bullets back to content", () => {
    const s = slide("title-body");
    const title = text(s, "title");
    const c = structuredClone(s.content);
    writeSlot(c, { ...title, paragraphs: [{ runs: parseInline("Новый **заголовок**") }] });
    expect(c.title).toBe("Новый **заголовок**");
    const body = text(s, "body");
    writeSlot(c, {
      ...body,
      paragraphs: [
        { runs: [{ text: "Один" }], list: "bullet" },
        { runs: [{ text: "Два" }], list: "bullet" },
      ],
    });
    expect(c.bullets).toEqual(["Один", "Два"]);
    expect(c.text).toBeUndefined();
  });

  it("maps indexed slots (columns, metrics, steps)", () => {
    const s = slide("three-column");
    const c = structuredClone(s.content);
    writeSlot(c, { ...text(s, "col-1-heading"), paragraphs: [{ runs: [{ text: "Другое" }] }] });
    expect(c.columns?.[1].heading).toBe("Другое");
  });
});

describe("relayout keeps manual work", () => {
  it("edited text survives a layout change and comes back", () => {
    const d = deckOf(slide("title-body"));
    const s0 = d.slides[0];
    const titleId = text(s0, "title").id;
    const edited = produce(d, (dr) =>
      updateElement(dr, s0.id, titleId, (el) => {
        if (el.kind === "text") el.paragraphs = [{ runs: [{ text: "Мой заголовок" }] }];
      }),
    );
    const s1 = edited.slides[0];
    const two = relayoutSlide(
      { ...s1, content: adaptContent(s1.content, "title-body", "two-column") },
      ctx,
      "two-column",
    ).slides[0];
    expect(two.layoutId).toBe("two-column");
    expect(text(two, "title").paragraphs[0].runs[0].text).toBe("Мой заголовок");
    expect(text(two, "title").id).toBe(titleId); // stable id → animated, selection kept
    const back = relayoutSlide(
      { ...two, content: adaptContent(two.content, "two-column", "title-body") },
      ctx,
      "title-body",
    ).slides[0];
    expect(back.content.bullets).toEqual(SAMPLE_RU["title-body"].bullets);
  });

  it("locked (moved) elements and free elements keep their place", () => {
    const s = slide("title-body");
    const title = text(s, "title");
    const free = cloneElements([title])[0];
    const moved = produce(deckOf(s), (dr) => {
      setFrames(dr, s.id, { [title.id]: { x: 300, y: 500, w: 900, h: 200 } });
      dr.slides[0].elements.push(free);
    }).slides[0];
    expect(moved.elements.find((e) => e.id === title.id)?.locked).toBe(true);
    const r = relayoutSlide(moved, { ...ctx, style: getStyle("noir") }).slides[0];
    expect(r.elements.find((e) => e.id === title.id)?.frame).toEqual({ x: 300, y: 500, w: 900, h: 200 });
    expect(r.elements.find((e) => e.id === free.id)).toBeTruthy();
  });

  it("deleting a slotted element removes it from content", () => {
    const s = slide("title");
    const sub = text(s, "subtitle");
    const d = produce(deckOf(s), (dr) => deleteElements(dr, s.id, [sub.id]));
    expect(d.slides[0].content.subtitle).toBeUndefined();
    const r = relayoutSlide(d.slides[0], ctx).slides[0];
    expect(r.elements.some((e) => e.slot === "subtitle")).toBe(false);
  });

  it("style change re-lays out the whole deck without overflow", () => {
    const ids = Object.keys(LAYOUTS) as LayoutId[];
    const d = deckOf(...ids.map(slide));
    for (const id of ["swiss", "noir", "atelier", "data"]) {
      const st = getStyle(id);
      const r = relayoutDeck({ ...d, styleId: id }, m, st);
      for (const s of r.slides) expect(overflowingElements(s.elements, st, m)).toEqual([]);
    }
  });
});

describe("adaptContent", () => {
  const all = Object.keys(LAYOUTS) as Exclude<LayoutId, "freeform">[];
  it("any layout can be switched to any other without losing the title or overflowing", () => {
    for (const from of all) {
      for (const to of all) {
        const src = SAMPLE_RU[from];
        const c = adaptContent(structuredClone(src), from, to);
        if (src.title && to !== "quote") expect(c.title).toBe(src.title);
        const r = fitSlide({ layoutId: to, content: c }, ctx);
        for (const f of r)
          expect(overflowingElements(f.slide.elements, style, m), `${from}→${to}`).toEqual([]);
      }
    }
  });

  it("bullets become columns, steps and table rows", () => {
    const c = SAMPLE_RU["title-body"];
    expect(adaptContent(c, "title-body", "two-column").columns).toHaveLength(2);
    expect(adaptContent(c, "title-body", "process").steps).toHaveLength(4);
    expect(adaptContent(c, "title-body", "table").table?.rows).toHaveLength(4);
    expect(adaptContent(c, "title-body", "diagram").diagram?.nodes).toHaveLength(4);
  });

  it("metrics become a chart", () => {
    const ch = adaptContent(SAMPLE_RU["big-number"], "big-number", "chart").chart;
    expect(ch?.series[0].values.every((v) => Number.isFinite(v))).toBe(true);
  });
});

describe("element and slide ops", () => {
  it("reorders z-index", () => {
    const s = slide("title-body");
    const ids = s.elements.map((e) => e.id);
    const d = produce(deckOf(s), (dr) => reorderElements(dr, s.id, [ids[0]], "front"));
    expect(d.slides[0].elements.at(-1)?.id).toBe(ids[0]);
    const d2 = produce(d, (dr) => reorderElements(dr, s.id, [ids[0]], "backward"));
    expect(d2.slides[0].elements.at(-2)?.id).toBe(ids[0]);
  });

  it("moves slides", () => {
    const d = deckOf(slide("title"), slide("quote"), slide("closing"));
    const r = produce(d, (dr) => moveSlide(dr, 0, 2));
    expect(r.slides.map((s) => s.layoutId)).toEqual(["quote", "closing", "title"]);
  });

  it("templates fit in every style", () => {
    for (const st of ["editorial", "swiss", "noir", "atelier", "data"].map(getStyle))
      for (const id of Object.keys(LAYOUTS) as Exclude<LayoutId, "freeform">[]) {
        const r = fitSlide({ layoutId: id, content: templateContent(id, "ru") }, { ...ctx, style: st });
        expect(r).toHaveLength(1);
        expect(overflowingElements(r[0].slide.elements, st, m)).toEqual([]);
      }
  });

  it("layout functions exist for templates", () => {
    expect(Object.keys(LAYOUTS)).toHaveLength(16);
  });
});
