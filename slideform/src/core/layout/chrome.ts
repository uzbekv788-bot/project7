import type { SlideContent } from "../model/types";
import { pad2, uid, type Builder } from "./builder";

export type Area = { x: number; y: number; w: number; bottom: number };

/** Composes the slide header for the style and returns the content area below it. */
export function header(
  b: Builder,
  c: SlideContent,
  o: { titleCols?: number; withPage?: boolean } = {},
): Area {
  const s = b.style;
  const comp = s.composition.header;
  const offset = s.composition.contentOffsetCols;
  const titleMax = (lines: number) => b.lineHeight("title") * lines + 1;
  let y = b.top;
  let x = b.mx;
  let w = b.cw;

  switch (comp) {
    case "index-offset": {
      const area = b.span(offset, 12);
      x = area.x;
      w = area.w;
      b.line(b.mx, y - 36, b.W - b.mx, y - 36, "text", s.treatment.ruleWidth);
      b.text(
        "page",
        "heading",
        { x: b.mx, y, w: b.span(0, offset).w, h: b.lineHeight("heading") },
        pad2(b.ctx.index + 1),
        { color: "accent" },
      );
      if (c.eyebrow)
        y =
          b.flow("eyebrow", "eyebrow", x, y, w, c.eyebrow, { maxH: b.lineHeight("eyebrow") * 2 }) + 12 * b.k;
      const tw = o.titleCols ? b.span(offset, Math.min(12, offset + o.titleCols)).w : w;
      y = b.flow("title", "title", x, y, tw, c.title, { maxH: titleMax(3) });
      break;
    }
    case "band": {
      const lh = b.lineHeight("eyebrow");
      b.text("eyebrow", "eyebrow", { x: b.mx, y, w: b.span(0, 9).w, h: lh }, c.eyebrow ?? b.ctx.deckTitle);
      b.text(
        "page",
        "footer",
        {
          x: b.span(9, 12).x,
          y: y + (lh - b.lineHeight("footer")) / 2,
          w: b.span(9, 12).w,
          h: b.lineHeight("footer"),
        },
        `${pad2(b.ctx.index + 1)} / ${pad2(b.ctx.total)}`,
        { align: "right" },
      );
      y += lh + 20 * b.k;
      b.line(b.mx, y, b.W - b.mx, y, "line", s.treatment.ruleWidth);
      y += 32 * b.k;
      y = b.flow("title", "title", x, y, o.titleCols ? b.span(0, o.titleCols).w : b.span(0, 11).w, c.title, {
        maxH: titleMax(3),
      });
      break;
    }
    default: {
      if (c.eyebrow)
        y =
          b.flow("eyebrow", "eyebrow", x, y, b.span(0, 9).w, c.eyebrow, {
            maxH: b.lineHeight("eyebrow") * 2,
          }) +
          16 * b.k;
      const tw = b.span(0, o.titleCols ?? (comp === "huge" ? 11 : 10)).w;
      y = b.flow("title", "title", x, y, tw, c.title, { maxH: titleMax(3) });
      if (comp === "huge" && c.title) {
        b.rect({ x, y: y + 22 * b.k, w: 72, h: 6 }, "accent");
        y += 28 * b.k;
      }
    }
  }
  if (c.subtitle && o.titleCols === undefined) {
    y += 12 * b.k;
    y = b.flow("subtitle", "subtitle", x, y, Math.min(w, b.span(0, 10).w), c.subtitle, {
      maxH: b.lineHeight("subtitle") * 2 + 1,
      scale: 0.8,
    });
  }
  return { x, y: y + b.gap * 0.9, w, bottom: b.H - b.bottom };
}

/** Footer: deck title, page number, rules — depending on the style. */
export function footer(b: Builder) {
  const s = b.style;
  if (!s.treatment.pageNumbers && !s.treatment.footerRule) return;
  const lh = b.lineHeight("footer");
  const y = b.H - b.bottom * 0.5 - lh / 2;
  const page = pad2(b.ctx.index + 1);
  switch (s.composition.header) {
    case "rule-top":
      b.line(b.mx, y - 20, b.W - b.mx, y - 20, "line", s.treatment.ruleWidth);
      b.text("footer", "footer", { x: b.mx, y, w: b.span(0, 9).w, h: lh }, b.ctx.deckTitle);
      b.text("page", "footer", { x: b.span(9, 12).x, y, w: b.span(9, 12).w, h: lh }, page, {
        align: "right",
      });
      break;
    case "index-offset":
      b.text(
        "footer",
        "footer",
        { x: b.span(s.composition.contentOffsetCols, 12).x, y, w: b.span(2, 10).w, h: lh },
        b.ctx.deckTitle,
      );
      break;
    case "huge":
      b.text(
        "page",
        "footer",
        { x: b.span(9, 12).x, y, w: b.span(9, 12).w, h: lh },
        `${page} / ${pad2(b.ctx.total)}`,
        { align: "right" },
      );
      break;
    case "band":
      b.line(b.mx, y - 20, b.W - b.mx, y - 20, "line", s.treatment.ruleWidth);
      b.text("footer", "footer", { x: b.mx, y, w: b.span(0, 10).w, h: lh }, b.ctx.deckTitle);
      break;
    default:
      break;
  }
}

/** Card background / rule for a column according to the style treatment. Returns inner padding. */
export function card(b: Builder, x: number, y: number, w: number, h: number, accent = false): number {
  const t = b.style.treatment;
  switch (t.card) {
    case "filled":
      b.rect({ x, y, w, h }, "surface", t.radius);
      return Math.round(b.gap * 0.62);
    case "outline":
      b.push({
        id: uid("el"),
        kind: "shape",
        shape: "rect",
        frame: { x, y, w, h },
        stroke: "line",
        strokeWidth: 2,
        radius: t.radius,
        decor: true,
        slot: "decor",
      });
      return Math.round(b.gap * 0.6);
    case "rule":
      b.line(
        x,
        y,
        x + w,
        y,
        accent ? "accent" : b.style.composition.header === "index-offset" ? "text" : "line",
        t.ruleWidth * (b.style.composition.header === "index-offset" ? 0.75 : 1),
      );
      return 0;
    default:
      return 0;
  }
}

export function cardTop(b: Builder): number {
  return b.style.treatment.card === "rule" ? 28 * b.k : 0;
}
