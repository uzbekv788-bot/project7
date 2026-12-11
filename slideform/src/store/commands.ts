"use client";

import type { Draft } from "immer";
import { uid } from "@/core/model/ids";
import { textToParagraphs } from "@/core/model/rich";
import type {
  ChartData,
  DiagramData,
  Frame,
  LayoutId,
  Slide,
  SlideElement,
  TableElement,
  TextElement,
} from "@/core/model/types";
import { SLIDE_H, SLIDE_W } from "@/core/model/types";
import {
  cloneElements,
  cloneSlide,
  deleteElements,
  deleteSlides,
  insertElements,
  insertSlides,
  moveSlide,
  reorderElements,
  roundFrame,
  setFrames,
  updateElement,
  type ZMove,
} from "@/core/edit/ops";
import { templateContent } from "@/core/edit/templates";
import { fitSlide } from "@/core/overflow/fit";
import { getStyle } from "@/core/styles/builtin";
import { getMeasurer } from "@/core/text/measure";
import { useEditor } from "./editor";

const st = () => useEditor.getState();

/** Current slide, or undefined. */
export function currentSlide(): Slide | undefined {
  const { deck, slideId } = st();
  return deck?.slides.find((s) => s.id === slideId);
}

export function selectedElements(): SlideElement[] {
  const slide = currentSlide();
  return slide ? slide.elements.filter((e) => st().selection.includes(e.id) && !e.decor) : [];
}

const PASTE_OFFSET = 32;

/** Moves the selection by a delta (keyboard nudge). Consecutive nudges merge into one history entry. */
export function nudge(dx: number, dy: number) {
  const slide = currentSlide();
  const ids = st().selection;
  if (!slide || !ids.length) return;
  const frames: Record<string, Frame> = {};
  for (const e of selectedElements()) frames[e.id] = { ...e.frame, x: e.frame.x + dx, y: e.frame.y + dy };
  st().apply("Сдвиг", (d) => setFrames(d, slide.id, frames), { coalesce: `nudge:${ids.join(",")}` });
}

/** Commits the transient gesture (move / resize / font size) as one history entry. */
export function commitGesture(label: string) {
  const { gesture, selection, slideId } = st();
  if (!gesture || !slideId) {
    st().setGesture(null);
    return;
  }
  const frames: Record<string, Frame> = {};
  const sizes: Record<string, number> = {};
  for (const [id, g] of Object.entries(gesture)) {
    if (g.frame) frames[id] = roundFrame(g.frame);
    if (g.fontScale !== undefined) sizes[id] = g.fontScale;
  }
  st().setGesture(null);
  const ids = Object.keys(gesture);
  if (!ids.length || !selection.length) return;
  st().apply(label, (d) => {
    if (Object.keys(frames).length) setFrames(d, slideId, frames);
    for (const [id, k] of Object.entries(sizes)) {
      updateElement(d, slideId, id, (el) => {
        if (el.kind === "text" || el.kind === "table" || el.kind === "chart" || el.kind === "diagram") {
          (el as { fontScale: number }).fontScale = k;
          if (el.slot) el.locked = true;
        }
      });
    }
  });
}

export function deleteSelection() {
  const slide = currentSlide();
  const ids = st().selection;
  if (!slide || !ids.length) return;
  st().apply("Удаление", (d) => deleteElements(d, slide.id, ids));
  st().select([]);
}

export function duplicateSelection() {
  const slide = currentSlide();
  const els = selectedElements();
  if (!slide || !els.length) return;
  const copies = cloneElements(els, PASTE_OFFSET);
  st().apply("Дублирование", (d) => insertElements(d, slide.id, copies), { focus: slide.id });
  st().select(copies.map((c) => c.id));
}

export function copySelection() {
  const els = selectedElements();
  if (els.length) st().setClipboard(structuredClone(els));
}

export function pasteClipboard() {
  const slide = currentSlide();
  const { clipboard } = st();
  if (!slide || !clipboard.length) return;
  const copies = cloneElements(clipboard, PASTE_OFFSET);
  st().apply("Вставка", (d) => insertElements(d, slide.id, copies), { focus: slide.id });
  st().select(copies.map((c) => c.id));
}

export function zOrder(move: ZMove) {
  const slide = currentSlide();
  const ids = st().selection;
  if (!slide || !ids.length) return;
  st().apply("Порядок слоёв", (d) => reorderElements(d, slide.id, ids, move));
}

export function setSelectedEditing(id: string | null) {
  st().setEditing(id);
}

/* ── Element insertion ───────────────────────────────────────── */

type Kind = "text" | "table" | "chart" | "diagram";

const DEFAULTS: Record<Kind, { w: number; h: number }> = {
  text: { w: 900, h: 220 },
  table: { w: 1100, h: 420 },
  chart: { w: 1000, h: 560 },
  diagram: { w: 1100, h: 520 },
};

function centred(w: number, h: number): Frame {
  return { x: Math.round((SLIDE_W - w) / 2), y: Math.round((SLIDE_H - h) / 2), w, h };
}

export function buildElement(kind: Kind | "image", lang: string, frame?: Frame): SlideElement {
  const ru = lang !== "en";
  const f =
    frame ??
    centred(DEFAULTS[kind === "image" ? "text" : kind].w, DEFAULTS[kind === "image" ? "text" : kind].h);
  switch (kind) {
    case "text":
      return {
        id: uid("el"),
        kind: "text",
        role: "body",
        frame: f,
        paragraphs: textToParagraphs(ru ? "Новый текст" : "New text"),
        fontScale: 1,
        align: "left",
        vAlign: "top",
      } satisfies TextElement;
    case "table":
      return {
        id: uid("el"),
        kind: "table",
        frame: f,
        header: true,
        rows: [
          [ru ? "Показатель" : "Metric", ru ? "Значение" : "Value"],
          ["—", "—"],
          ["—", "—"],
        ],
        colWidths: [1, 1],
        fontScale: 1,
      } satisfies TableElement;
    case "chart":
      return {
        id: uid("el"),
        kind: "chart",
        frame: f,
        chart: {
          type: "column",
          categories: ["Q1", "Q2", "Q3", "Q4"],
          series: [{ name: ru ? "Значения" : "Values", values: [10, 14, 12, 18] }],
          showValues: true,
        },
        fontScale: 1,
      };
    case "diagram":
      return {
        id: uid("el"),
        kind: "diagram",
        frame: f,
        diagram: diagramFrom("flow", [
          ru ? "Шаг 1" : "Step 1",
          ru ? "Шаг 2" : "Step 2",
          ru ? "Шаг 3" : "Step 3",
        ]),
        fontScale: 1,
      };
    default:
      throw new Error("image is inserted via insertImage");
  }
}

export function insertElement(kind: Kind) {
  const slide = currentSlide();
  if (!slide) return;
  const el = buildElement(kind, st().deck?.language ?? "ru");
  st().apply("Вставка: " + LABEL[kind], (d) => insertElements(d, slide.id, [el]), { focus: slide.id });
  st().select([el.id]);
}

const LABEL: Record<Kind, string> = { text: "текст", table: "таблица", chart: "диаграмма", diagram: "схема" };

/** Inserts an image asset, fitted into the slide with its aspect ratio. */
export function insertImage(src: string, w: number, h: number) {
  const slide = currentSlide();
  if (!slide) return;
  const maxW = 900;
  const maxH = 640;
  const k = Math.min(maxW / w, maxH / h, 1);
  const fw = Math.round(w * k);
  const fh = Math.round(h * k);
  const el: SlideElement = {
    id: uid("el"),
    kind: "image",
    frame: centred(fw, fh),
    src,
    fit: "cover",
    radius: 0,
  };
  st().apply("Вставка: изображение", (d) => insertElements(d, slide.id, [el]), { focus: slide.id });
  st().select([el.id]);
}

export function diagramFrom(variant: DiagramData["variant"], labels: string[]): DiagramData {
  const nodes = labels.map((label, i) => ({ id: `n${i + 1}`, label }));
  const edges: DiagramData["edges"] = [];
  if (variant === "tree") {
    nodes.forEach((_, i) => {
      if (i > 0) edges.push({ from: nodes[Math.floor((i - 1) / 2)].id, to: nodes[i].id });
    });
  } else {
    nodes.slice(1).forEach((n, i) => edges.push({ from: nodes[i].id, to: n.id }));
    if (variant === "cycle" && nodes.length > 2)
      edges.push({ from: nodes[nodes.length - 1].id, to: nodes[0].id });
  }
  return { variant, nodes, edges };
}

/* ── Element properties ──────────────────────────────────────── */

/** Applies a change to one element; slotted elements keep their manual frame if `lock` is set. */
export function patchElement(
  label: string,
  id: string,
  fn: (el: Draft<SlideElement>) => void,
  lock = false,
  coalesce?: string,
) {
  const slide = currentSlide();
  if (!slide) return;
  st().apply(
    label,
    (d) =>
      updateElement(d, slide.id, id, (el) => {
        fn(el);
        if (lock && el.slot) el.locked = true;
      }),
    { coalesce },
  );
}

export function setTextProps(
  id: string,
  patch: Partial<Pick<TextElement, "align" | "vAlign" | "color">>,
  label = "Свойства текста",
) {
  patchElement(label, id, (el) => {
    if (el.kind === "text") Object.assign(el, patch);
  });
}

export function setFit(id: string, fit: "cover" | "contain") {
  patchElement("Изображение", id, (el) => {
    if (el.kind === "image") el.fit = fit;
  });
}

export function setChartData(id: string, chart: ChartData) {
  patchElement(
    "Данные диаграммы",
    id,
    (el) => {
      if (el.kind === "chart") el.chart = structuredClone(chart) as Draft<ChartData>;
    },
    false,
    `chart:${id}`,
  );
}

export function setTableData(id: string, rows: string[][], header: boolean) {
  patchElement(
    "Таблица",
    id,
    (el) => {
      if (el.kind !== "table") return;
      const cols = Math.max(1, ...rows.map((r) => r.length));
      el.rows = rows.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? ""));
      el.header = header;
      el.colWidths = Array.from({ length: cols }, (_, i) => el.colWidths[i] ?? 1);
    },
    false,
    `table:${id}`,
  );
}

export function setDiagram(id: string, diagram: DiagramData) {
  patchElement(
    "Схема",
    id,
    (el) => {
      if (el.kind === "diagram") el.diagram = structuredClone(diagram) as Draft<DiagramData>;
    },
    false,
    `diagram:${id}`,
  );
}

export function setElementFontScale(id: string, k: number) {
  patchElement("Размер шрифта", id, (el) => {
    if ("fontScale" in el) (el as { fontScale: number }).fontScale = k;
    if (el.slot) el.locked = true;
  });
}

/* ── Slides ──────────────────────────────────────────────────── */

function fitBase() {
  const { deck } = st();
  if (!deck) throw new Error("no deck");
  return { style: getStyle(deck.styleId), m: getMeasurer(), deckTitle: deck.title, language: deck.language };
}

export function addSlide(layoutId: Exclude<LayoutId, "freeform">) {
  const { deck, slideId } = st();
  if (!deck) return;
  const at = Math.max(0, deck.slides.findIndex((s) => s.id === slideId) + 1);
  const fitted = fitSlide(
    { layoutId, content: templateContent(layoutId, deck.language) },
    { ...fitBase(), index: at, total: deck.slides.length + 1 },
  );
  const slides = fitted.map((f) => f.slide);
  st().apply("Новый слайд", (d) => insertSlides(d, at, slides), { focus: slides[0].id });
  st().setSlide(slides[0].id);
}

export function duplicateSlide(id: string) {
  const { deck } = st();
  if (!deck) return;
  const i = deck.slides.findIndex((s) => s.id === id);
  if (i < 0) return;
  const copy = cloneSlide(deck.slides[i]);
  st().apply("Копия слайда", (d) => insertSlides(d, i + 1, [copy]), { focus: copy.id });
  st().setSlide(copy.id);
}

export function deleteSlide(id: string) {
  const { deck, slideId } = st();
  if (!deck || deck.slides.length <= 1) return;
  const i = deck.slides.findIndex((s) => s.id === id);
  const next = deck.slides[i + 1] ?? deck.slides[i - 1];
  st().apply("Удаление слайда", (d) => deleteSlides(d, [id]), { focus: next.id });
  if (slideId === id) st().setSlide(next.id);
}

export function reorderSlide(from: number, to: number) {
  const { deck, slideId } = st();
  if (!deck || from === to) return;
  const moved = deck.slides[from];
  st().apply("Порядок слайдов", (d) => moveSlide(d, from, to), { focus: moved.id });
  if (slideId) st().setSlide(slideId);
}
