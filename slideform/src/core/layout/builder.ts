import { uid } from "../model/ids";
import { bulletsToParagraphs, textToParagraphs } from "../model/rich";
import {
  SLIDE_H,
  SLIDE_W,
  type Align,
  type Color,
  type Density,
  type Frame,
  type Paragraph,
  type SlideElement,
  type TextElement,
  type TextRole,
  type VAlign,
} from "../model/types";
import type { Style } from "../styles/types";
import { layoutText } from "../text/layout";
import type { Measurer } from "../text/measure";
import { textStyleFor } from "../text/style";

export type LayoutCtx = {
  style: Style;
  density: Density;
  /** 0-based slide index and total, for page numbers. */
  index: number;
  total: number;
  deckTitle: string;
  m: Measurer;
};

export type Box = { x: number; y: number; w: number; h: number };

export type TextOpts = {
  align?: Align;
  vAlign?: VAlign;
  color?: Color;
  scale?: number;
  list?: Paragraph["list"];
};

export function toParagraphs(
  content: string | string[] | Paragraph[],
  list?: Paragraph["list"],
): Paragraph[] {
  if (typeof content === "string") return textToParagraphs(content, list);
  if (content.length && typeof content[0] === "string")
    return bulletsToParagraphs(content as string[], list ?? "bullet");
  return content as Paragraph[];
}

/** Accumulates elements and provides grid and measuring helpers for layouts. */
export class Builder {
  els: SlideElement[] = [];
  readonly k: number;
  readonly mx: number;
  readonly top: number;
  readonly bottom: number;
  readonly gap: number;
  readonly gutter: number;
  readonly W = SLIDE_W;
  readonly H = SLIDE_H;

  constructor(readonly ctx: LayoutCtx) {
    const s = ctx.style;
    this.k = ctx.density === "compact" ? 0.78 : 1;
    this.mx = s.margin.x * (ctx.density === "compact" ? 0.86 : 1);
    this.top = s.margin.top * (ctx.density === "compact" ? 0.82 : 1);
    this.bottom = s.margin.bottom * (ctx.density === "compact" ? 0.86 : 1);
    this.gap = s.gap * this.k;
    this.gutter = Math.round(s.gap * 0.5);
  }

  get style() {
    return this.ctx.style;
  }

  /** Inner content width. */
  get cw() {
    return this.W - this.mx * 2;
  }

  /** Column span on a 12-column grid: [c0, c1). */
  span(c0: number, c1: number): { x: number; w: number } {
    const col = (this.cw - this.gutter * 11) / 12;
    return { x: this.mx + c0 * (col + this.gutter), w: (c1 - c0) * (col + this.gutter) - this.gutter };
  }

  /** Base scale for body-like roles in compact density. */
  bodyScale(base = 1) {
    return base * (this.ctx.density === "compact" ? 0.92 : 1);
  }

  measure(
    role: TextRole,
    content: string | string[] | Paragraph[],
    w: number,
    scale = 1,
    list?: Paragraph["list"],
  ): number {
    const st = textStyleFor(this.style, role, scale);
    return layoutText(this.ctx.m, toParagraphs(content, list), st, { w, h: 1e6 }).contentHeight;
  }

  lineHeight(role: TextRole, scale = 1) {
    const r = this.style.roles[role];
    return r.size * scale * r.lineHeight;
  }

  text(
    slot: string,
    role: TextRole,
    frame: Frame,
    content: string | string[] | Paragraph[],
    o: TextOpts = {},
  ): TextElement {
    const el: TextElement = {
      id: uid("el"),
      kind: "text",
      slot,
      role,
      frame: round(frame),
      paragraphs: toParagraphs(content, o.list),
      fontScale: o.scale ?? 1,
      align: o.align,
      vAlign: o.vAlign,
      color: o.color,
    };
    this.els.push(el);
    return el;
  }

  /** Places measured text and returns its bottom edge (frame capped to maxH). */
  flow(
    slot: string,
    role: TextRole,
    x: number,
    y: number,
    w: number,
    content: string | string[] | Paragraph[] | undefined,
    o: TextOpts & { maxH?: number; minLines?: number } = {},
  ): number {
    if (!content || (Array.isArray(content) && !content.length)) return y;
    const scale = o.scale ?? 1;
    const measured = this.measure(role, content, w, scale, o.list);
    const minH = (o.minLines ?? 0) * this.lineHeight(role, scale);
    const h = Math.max(minH, Math.min(measured, o.maxH ?? Infinity));
    this.text(slot, role, { x, y, w, h }, content, o);
    return y + h;
  }

  rect(frame: Frame, fill: Color, radius?: number, slot = "decor") {
    this.els.push({
      id: uid("el"),
      kind: "shape",
      shape: "rect",
      frame: round(frame),
      fill,
      radius,
      decor: true,
      slot,
    });
  }

  line(x1: number, y1: number, x2: number, y2: number, stroke: Color, width: number) {
    const horizontal = Math.abs(y2 - y1) < Math.abs(x2 - x1);
    const frame = horizontal
      ? { x: Math.min(x1, x2), y: y1 - width / 2, w: Math.abs(x2 - x1), h: width }
      : { x: x1 - width / 2, y: Math.min(y1, y2), w: width, h: Math.abs(y2 - y1) };
    this.els.push({
      id: uid("el"),
      kind: "shape",
      shape: "rect",
      frame: round(frame),
      fill: stroke,
      decor: true,
      slot: "decor",
    });
  }

  ellipse(frame: Frame, fill: Color) {
    this.els.push({
      id: uid("el"),
      kind: "shape",
      shape: "ellipse",
      frame: round(frame),
      fill,
      decor: true,
      slot: "decor",
    });
  }

  push(el: SlideElement) {
    this.els.push({ ...el, frame: round(el.frame) });
  }
}

function round(f: Frame): Frame {
  return {
    x: Math.round(f.x * 10) / 10,
    y: Math.round(f.y * 10) / 10,
    w: Math.round(f.w * 10) / 10,
    h: Math.round(f.h * 10) / 10,
  };
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export { uid };
