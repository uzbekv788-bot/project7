import type { LayoutId, Paragraph, SlideContent, SlideElement } from "../model/types";
import { bulletsToParagraphs, textToParagraphs } from "../model/rich";
import { tableGeometry } from "../table/geometry";
import { Builder, pad2, uid, type LayoutCtx } from "./builder";
import { card, cardTop, footer, header, type Area } from "./chrome";

export type LayoutFn = (c: SlideContent, ctx: LayoutCtx) => SlideElement[];

const BUILTIN_COVER: Record<string, string> = {
  editorial: "builtin:grid",
  swiss: "builtin:blocks",
  noir: "builtin:orbit",
  atelier: "builtin:arch",
  data: "builtin:bars",
};

export function defaultCover(styleId: string): string {
  return BUILTIN_COVER[styleId] ?? "builtin:grid";
}

/** Text + bullets of a block as paragraphs. */
export function bodyParagraphs(
  text?: string,
  bullets?: string[],
  list: Paragraph["list"] = "bullet",
): Paragraph[] {
  return [
    ...(text ? textToParagraphs(text) : []),
    ...(bullets?.length ? bulletsToParagraphs(bullets, list) : []),
  ];
}

function columnsArea(b: Builder, a: Area, n: number, gapK = 1) {
  const gap = b.gap * gapK;
  const w = (a.w - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => ({ x: a.x + i * (w + gap), w }));
}

/* ── Title ─────────────────────────────────────────────────────── */
const title: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const s = ctx.style;
  const tl = (lines: number, scale: number) => b.lineHeight("title", scale) * lines + 1;
  switch (s.composition.title) {
    case "swiss": {
      b.rect({ x: b.mx, y: b.top, w: 56, h: 56 }, "accent");
      if (c.eyebrow)
        b.text(
          "eyebrow",
          "eyebrow",
          { x: b.span(2, 12).x, y: b.top + 12, w: b.span(2, 12).w, h: b.lineHeight("eyebrow") },
          c.eyebrow,
          { color: "text" },
        );
      let y = b.top + 150 * b.k;
      y = b.flow("title", "title", b.mx, y, b.span(0, 11).w, c.title, { scale: 1.45, maxH: tl(3, 1.45) });
      b.line(b.mx, b.H - b.bottom - 150, b.W - b.mx, b.H - b.bottom - 150, "text", s.treatment.ruleWidth);
      b.flow("subtitle", "subtitle", b.span(6, 12).x, b.H - b.bottom - 120, b.span(6, 12).w, c.subtitle, {
        maxH: b.lineHeight("subtitle") * 3 + 1,
      });
      b.flow("footer", "label", b.mx, b.H - b.bottom - 120, b.span(0, 5).w, c.footer, {
        maxH: b.lineHeight("label") * 3 + 1,
      });
      void y;
      break;
    }
    case "noir": {
      const w = b.span(0, 11).w;
      const th = Math.min(b.measure("title", c.title ?? "", w, 1.5), tl(3, 1.5));
      const sh = c.subtitle
        ? Math.min(b.measure("subtitle", c.subtitle, b.span(0, 8).w), b.lineHeight("subtitle") * 2 + 1) + 40
        : 0;
      const eh = c.eyebrow ? b.lineHeight("eyebrow") + 36 : 0;
      let y = (b.H - th - sh - eh) / 2 - 20;
      if (c.eyebrow) y = b.flow("eyebrow", "eyebrow", b.mx, y, w, c.eyebrow) + 36;
      y = b.flow("title", "title", b.mx, y, w, c.title, { scale: 1.5, maxH: tl(3, 1.5) });
      if (c.subtitle)
        b.flow("subtitle", "subtitle", b.mx, y + 40, b.span(0, 8).w, c.subtitle, {
          maxH: b.lineHeight("subtitle") * 2 + 1,
        });
      b.rect({ x: b.mx, y: b.H - b.bottom - 6, w: 72, h: 6 }, "accent");
      b.flow(
        "footer",
        "footer",
        b.span(6, 12).x,
        b.H - b.bottom - b.lineHeight("footer"),
        b.span(6, 12).w,
        c.footer,
        { align: "right", maxH: b.lineHeight("footer") * 2 },
      );
      break;
    }
    case "atelier": {
      const img = { x: b.W * 0.56, y: b.top, w: b.W * 0.44 - b.mx, h: b.H - b.top - b.bottom };
      b.push({
        id: uid("el"),
        kind: "image",
        slot: "image",
        frame: img,
        src: c.image?.src ?? defaultCover(s.id),
        fit: "cover",
        radii: [img.w / 2, img.w / 2, 0, 0],
        alt: c.image?.alt,
      });
      const w = b.W * 0.56 - b.mx - b.gap * 1.5;
      const th = Math.min(b.measure("title", c.title ?? "", w, 1.25), tl(4, 1.25));
      const sh = c.subtitle
        ? Math.min(b.measure("subtitle", c.subtitle, w), b.lineHeight("subtitle") * 3 + 1) + 32
        : 0;
      const eh = c.eyebrow ? b.lineHeight("eyebrow") + 28 : 0;
      let y = (b.H - th - sh - eh) / 2;
      if (c.eyebrow) y = b.flow("eyebrow", "eyebrow", b.mx, y, w, c.eyebrow) + 28;
      y = b.flow("title", "title", b.mx, y, w, c.title, { scale: 1.25, maxH: tl(4, 1.25) });
      if (c.subtitle)
        b.flow("subtitle", "subtitle", b.mx, y + 32, w, c.subtitle, {
          maxH: b.lineHeight("subtitle") * 3 + 1,
        });
      b.flow("footer", "footer", b.mx, b.H - b.bottom - b.lineHeight("footer"), w, c.footer, {
        maxH: b.lineHeight("footer") * 2,
      });
      break;
    }
    case "data": {
      const lh = b.lineHeight("eyebrow");
      b.text("eyebrow", "eyebrow", { x: b.mx, y: b.top, w: b.span(0, 9).w, h: lh }, c.eyebrow ?? "");
      b.line(b.mx, b.top + lh + 20, b.W - b.mx, b.top + lh + 20, "line", s.treatment.ruleWidth);
      const w = b.span(0, 9).w;
      const th = Math.min(b.measure("title", c.title ?? "", w, 1.3), tl(3, 1.3));
      let y = b.H * 0.5 - th / 2 - 40;
      y = b.flow("title", "title", b.mx, y, w, c.title, { scale: 1.3, maxH: tl(3, 1.3) });
      if (c.subtitle)
        b.flow("subtitle", "subtitle", b.mx, y + 32, b.span(0, 8).w, c.subtitle, {
          maxH: b.lineHeight("subtitle") * 2 + 1,
        });
      const fy = b.H - b.bottom - b.lineHeight("footer");
      b.line(b.mx, fy - 24, b.W - b.mx, fy - 24, "line", s.treatment.ruleWidth);
      b.rect({ x: b.mx, y: fy - 24 - 3, w: b.span(0, 3).w, h: 6 }, "accent");
      b.flow("footer", "footer", b.mx, fy, b.span(0, 9).w, c.footer, { maxH: b.lineHeight("footer") });
      break;
    }
    default: {
      // editorial: bottom-anchored title, rule and byline
      if (c.eyebrow) b.flow("eyebrow", "eyebrow", b.mx, b.top, b.span(0, 8).w, c.eyebrow);
      const w = b.span(0, 10).w;
      const th = Math.min(b.measure("title", c.title ?? "", w, 1.4), tl(3, 1.4));
      const sh = c.subtitle
        ? Math.min(b.measure("subtitle", c.subtitle, b.span(0, 8).w), b.lineHeight("subtitle") * 2 + 1)
        : 0;
      const ruleY = b.H - b.bottom - b.lineHeight("footer") - 36;
      let y = ruleY - 64 - sh - (sh ? 28 : 0) - th;
      y = b.flow("title", "title", b.mx, y, w, c.title, { scale: 1.4, maxH: tl(3, 1.4) });
      if (c.subtitle)
        b.flow("subtitle", "subtitle", b.mx, y + 28, b.span(0, 8).w, c.subtitle, {
          maxH: b.lineHeight("subtitle") * 2 + 1,
        });
      b.line(b.mx, ruleY, b.W - b.mx, ruleY, "text", s.treatment.ruleWidth);
      b.flow("footer", "footer", b.mx, ruleY + 24, b.span(0, 12).w, c.footer, {
        maxH: b.lineHeight("footer"),
      });
    }
  }
  return b.els;
};

/* ── Section ───────────────────────────────────────────────────── */
const section: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const p = ctx.style.palette;
  b.rect({ x: 0, y: 0, w: b.W, h: b.H }, p.sectionBg as `#${string}`, 0, "background");
  const fg = p.sectionText as `#${string}`;
  const num = c.eyebrow ?? pad2(ctx.index + 1);
  const comp = ctx.style.composition.title;
  if (comp === "swiss" || comp === "noir") {
    b.flow("eyebrow", "metric", b.mx, b.top - 20, b.span(0, 6).w, num, {
      color: fg,
      scale: comp === "swiss" ? 1.6 : 1.3,
      maxH: b.lineHeight("metric", 1.6),
    });
    const w = b.span(0, 10).w;
    const th = Math.min(b.measure("title", c.title ?? "", w, 1.2), b.lineHeight("title", 1.2) * 3 + 1);
    let y = b.H - b.bottom - th - (c.subtitle ? b.lineHeight("subtitle") * 2 + 24 : 0);
    y = b.flow("title", "title", b.mx, y, w, c.title, {
      color: fg,
      scale: 1.2,
      maxH: b.lineHeight("title", 1.2) * 3 + 1,
    });
    b.flow("subtitle", "subtitle", b.mx, y + 24, b.span(0, 9).w, c.subtitle, {
      color: fg,
      maxH: b.lineHeight("subtitle") * 2 + 1,
    });
  } else {
    const left = b.span(0, 4);
    const right = b.span(4, 12);
    const th = Math.min(b.measure("title", c.title ?? "", right.w, 1.2), b.lineHeight("title", 1.2) * 3 + 1);
    const sh = c.subtitle
      ? Math.min(b.measure("subtitle", c.subtitle, right.w), b.lineHeight("subtitle") * 2 + 1) + 28
      : 0;
    const y0 = (b.H - th - sh) / 2;
    b.text("eyebrow", "metric", { x: left.x, y: y0 - 10, w: left.w, h: b.lineHeight("metric", 0.9) }, num, {
      color: fg,
      scale: 0.9,
    });
    const y = b.flow("title", "title", right.x, y0, right.w, c.title, {
      color: fg,
      scale: 1.2,
      maxH: b.lineHeight("title", 1.2) * 3 + 1,
    });
    b.flow("subtitle", "subtitle", right.x, y + 28, right.w, c.subtitle, {
      color: fg,
      maxH: b.lineHeight("subtitle") * 2 + 1,
    });
  }
  return b.els;
};

/* ── Title + body ──────────────────────────────────────────────── */
const titleBody: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const body = bodyParagraphs(c.text, c.bullets);
  const scale = b.bodyScale(c.bullets && c.bullets.length <= 3 && !c.text ? 1.12 : 1);
  if (ctx.style.composition.splitTitleBody) {
    const left = b.span(0, 5);
    const right = b.span(5, 12);
    let y = b.top;
    if (c.eyebrow) y = b.flow("eyebrow", "eyebrow", left.x, y, left.w, c.eyebrow) + 16;
    y = b.flow("title", "title", left.x, y, left.w, c.title, { maxH: b.lineHeight("title") * 6 + 1 });
    if (c.subtitle)
      b.flow("subtitle", "subtitle", left.x, y + 20, left.w, c.subtitle, {
        scale: 0.75,
        maxH: b.lineHeight("subtitle", 0.75) * 4 + 1,
      });
    const top = b.top + (c.eyebrow ? b.lineHeight("eyebrow") + 16 : 0) + 6;
    b.text(
      "body",
      "body",
      { x: right.x + b.gap * 0.5, y: top, w: right.w - b.gap * 0.5, h: b.H - b.bottom - top },
      body,
      { scale },
    );
  } else {
    const a = header(b, c);
    const cols = ctx.style.composition.contentOffsetCols;
    const w = b.span(cols, Math.min(12, cols + 9)).w;
    b.text("body", "body", { x: a.x, y: a.y, w, h: a.bottom - a.y }, body, { scale });
  }
  footer(b);
  return b.els;
};

/* ── Columns ───────────────────────────────────────────────────── */
function columnsLayout(n: number | "auto", numbered: boolean): LayoutFn {
  return (c, ctx) => {
    const b = new Builder(ctx);
    const a = header(b, c);
    const cols = (c.columns ?? []).slice(0, 4);
    const count = n === "auto" ? Math.max(1, cols.length) : n;
    const spans = columnsArea(b, a, count, ctx.style.treatment.card === "rule" ? 1 : 0.6);
    const area = a.bottom - a.y;
    const headingScale = count >= 3 ? 0.85 : 0.95;
    const bodyScale = b.bodyScale(count >= 3 ? 0.88 : 0.95);
    const showNum = numbered && ctx.style.treatment.numbering !== "none";
    const padGuess =
      ctx.style.treatment.card === "rule" || ctx.style.treatment.card === "none"
        ? 0
        : Math.round(b.gap * 0.62);
    // Height that the tallest column needs; cards are not stretched far beyond their content.
    const needed =
      Math.max(
        ...spans.map((sp, i) => {
          const col = cols[i] ?? {};
          const w = sp.w - padGuess * 2;
          const body = bodyParagraphs(col.text, col.bullets);
          return (
            (showNum ? b.lineHeight("label") + 12 * b.k : 0) +
            (col.heading
              ? Math.min(b.measure("heading", col.heading, w, headingScale), b.lineHeight("heading") * 3) +
                16 * b.k
              : 0) +
            (body.length ? b.measure("body", body, w, bodyScale) : 0)
          );
        }),
      ) +
      padGuess * 2 +
      cardTop(b) +
      b.gap * 0.5;
    const h = Math.min(area, Math.max(needed, area * 0.62));
    spans.forEach((sp, i) => {
      const col = cols[i] ?? {};
      const pad = card(b, sp.x, a.y, sp.w, h, i === 0 && ctx.style.id === "editorial");
      const x = sp.x + pad;
      const w = sp.w - pad * 2;
      let y = a.y + pad + cardTop(b);
      if (showNum) {
        const label = ctx.style.treatment.numbering === "padded" ? pad2(i + 1) : String(i + 1);
        y = b.flow(`col-${i}-num`, "label", x, y, w, label, { color: "accent" }) + 12 * b.k;
      }
      y = b.flow(`col-${i}-heading`, "heading", x, y, w, col.heading, {
        scale: headingScale,
        maxH: b.lineHeight("heading") * 3 + 1,
      });
      if (col.heading) y += 16 * b.k;
      const body = bodyParagraphs(col.text, col.bullets);
      if (body.length)
        b.text(`col-${i}-body`, "body", { x, y, w, h: a.y + h - pad - y }, body, { scale: bodyScale });
    });
    footer(b);
    return b.els;
  };
}

const comparison: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const a = header(b, c);
  const cols = (c.columns ?? []).slice(0, 2);
  const gap = b.gap * 1.6;
  const w = (a.w - gap) / 2;
  const h = a.bottom - a.y;
  b.line(a.x + w + gap / 2, a.y, a.x + w + gap / 2, a.bottom, "line", 2);
  [0, 1].forEach((i) => {
    const col = cols[i] ?? {};
    const x = a.x + i * (w + gap);
    b.rect({ x, y: a.y, w: 48, h: 8 }, i === 0 ? "accent" : "accent2", 2);
    let y = a.y + 36 * b.k;
    y =
      b.flow(`col-${i}-heading`, "heading", x, y, w, col.heading, { maxH: b.lineHeight("heading") * 2 + 1 }) +
      20 * b.k;
    const body = bodyParagraphs(col.text, col.bullets);
    if (body.length)
      b.text(`col-${i}-body`, "body", { x, y, w, h: a.y + h - y }, body, { scale: b.bodyScale(0.95) });
  });
  footer(b);
  return b.els;
};

/* ── Quote ─────────────────────────────────────────────────────── */
const quote: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const q = c.quote ?? { text: c.text ?? c.title ?? "" };
  const s = ctx.style;
  const markScale = 2.4;
  const left = b.span(s.composition.contentOffsetCols || 1, 12);
  const authorH = (q.author ? b.lineHeight("label") : 0) + (q.role ? b.lineHeight("caption") : 0);
  const maxQ = b.H - b.top - b.bottom - authorH - 160;
  const qh = Math.min(b.measure("quote", q.text, left.w), maxQ);
  const y0 = Math.max(b.top + 60, (b.H - qh - authorH - 56) / 2);
  b.text(
    "quote-mark",
    "quote",
    {
      x: b.mx - 8,
      y: y0 - b.lineHeight("quote", markScale) * 0.42,
      w: left.x - b.mx + 40,
      h: b.lineHeight("quote", markScale),
    },
    "“",
    { color: "accent", scale: markScale },
  );
  const y = b.flow("quote", "quote", left.x, y0, left.w, q.text, { maxH: maxQ });
  if (q.author || q.role) {
    b.line(left.x, y + 48, left.x + 56, y + 48, "accent", 3);
    let ay = b.flow("quote-author", "label", left.x, y + 72, left.w, q.author);
    ay = b.flow("quote-role", "caption", left.x, ay + 4, left.w, q.role);
    void ay;
  }
  footer(b);
  return b.els;
};

/* ── Big numbers ───────────────────────────────────────────────── */
const bigNumber: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const metrics = (c.metrics ?? []).slice(0, 6);
  const n = Math.max(1, metrics.length);
  const a = c.title || c.eyebrow ? header(b, c) : { x: b.mx, y: b.top, w: b.cw, bottom: b.H - b.bottom };
  const perRow = n <= 4 ? n : 3;
  const rows = Math.ceil(n / perRow);
  const scale = n === 1 ? 1.5 : n === 2 ? 1.15 : n === 3 ? 0.95 : n === 4 ? 0.75 : 0.7;
  const rowGap = b.gap;
  const rowH = (a.bottom - a.y - rowGap * (rows - 1)) / rows;
  const spans = columnsArea(b, a, perRow, ctx.style.treatment.card === "rule" ? 1 : 0.6);
  metrics.forEach((mt, i) => {
    const r = Math.floor(i / perRow);
    const sp = spans[i % perRow];
    const y0 = a.y + r * (rowH + rowGap);
    const pad = card(b, sp.x, y0, sp.w, rowH);
    const x = sp.x + pad;
    const w = sp.w - pad * 2;
    const labelScaleM = n === 1 ? 1.25 : 1;
    const blockH =
      b.lineHeight("metric", scale) +
      12 * b.k +
      Math.min(b.measure("label", mt.label, w, labelScaleM), b.lineHeight("label", labelScaleM) * 3) +
      (mt.note ? 10 + b.measure("caption", mt.note, w) : 0);
    const free = rowH - pad * 2 - cardTop(b) - blockH;
    let y =
      y0 +
      pad +
      cardTop(b) +
      (free > 0 && ctx.style.treatment.card !== "rule" ? free / 2 : free > 0 ? free * 0.35 : 0);
    y =
      b.flow(`metric-${i}-value`, "metric", x, y, w, mt.value, {
        scale,
        maxH: b.lineHeight("metric", scale) + 1,
      }) +
      12 * b.k;
    const labelScale = n === 1 ? 1.25 : 1;
    y = b.flow(`metric-${i}-label`, "label", x, y, w, mt.label, {
      scale: labelScale,
      maxH: b.lineHeight("label", labelScale) * 3 + 1,
    });
    if (mt.note)
      b.text(
        `metric-${i}-note`,
        "caption",
        { x, y: y + 10, w, h: Math.max(b.lineHeight("caption"), y0 + rowH - pad - y - 10) },
        mt.note,
      );
  });
  footer(b);
  return b.els;
};

/* ── Timeline & process ────────────────────────────────────────── */
const timeline: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const a = header(b, c);
  const steps = (c.steps ?? []).slice(0, 7);
  const n = Math.max(1, steps.length);
  const colW = a.w / n;
  const dateH = b.lineHeight("label") * 2;
  const est =
    dateH + 28 * b.k + 40 * b.k + b.lineHeight("heading", 0.82) * 2 + b.lineHeight("body", 0.82) * 3;
  const lineY = a.y + Math.max(0, (a.bottom - a.y - est) * 0.4) + dateH + 28 * b.k;
  b.line(a.x, lineY, a.x + a.w, lineY, "line", 2);
  steps.forEach((st, i) => {
    const x = a.x + i * colW;
    const w = colW - b.gap * 0.5;
    if (st.date)
      b.text(`step-${i}-date`, "label", { x, y: lineY - 28 * b.k - dateH, w, h: dateH }, st.date, {
        color: "accent",
        vAlign: "bottom",
      });
    b.ellipse({ x: x - 1, y: lineY - 10, w: 20, h: 20 }, i === 0 ? "accent" : "text");
    let y = lineY + 40 * b.k;
    y =
      b.flow(`step-${i}-title`, "heading", x, y, w, st.title, {
        scale: n > 4 ? 0.72 : 0.82,
        maxH: b.lineHeight("heading", 0.82) * 3 + 1,
      }) +
      12 * b.k;
    if (st.text)
      b.text(`step-${i}-text`, "body", { x, y, w, h: a.bottom - y }, st.text, {
        scale: b.bodyScale(n > 4 ? 0.74 : 0.82),
      });
  });
  footer(b);
  return b.els;
};

const processLayout: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const a = header(b, c);
  const steps = (c.steps ?? []).slice(0, 8);
  const n = Math.max(1, steps.length);
  const perRow = n <= 4 ? n : Math.ceil(n / 2);
  const rows = Math.ceil(n / perRow);
  const spans = columnsArea(b, a, perRow, 0.5);
  const rowGap = b.gap * 0.6;
  const maxRowH = (a.bottom - a.y - rowGap * (rows - 1)) / rows;
  const padGuess =
    ctx.style.treatment.card === "rule" || ctx.style.treatment.card === "none" ? 0 : Math.round(b.gap * 0.62);
  const titleScale = perRow > 3 ? 0.76 : 0.85;
  const textScale = b.bodyScale(perRow > 3 ? 0.78 : 0.86);
  const needed =
    Math.max(
      ...steps.map((st, i) => {
        const w = spans[i % perRow].w - padGuess * 2;
        return (
          b.lineHeight("metric", 0.36) +
          16 * b.k +
          Math.min(b.measure("heading", st.title, w, titleScale), b.lineHeight("heading", titleScale) * 3) +
          12 * b.k +
          (st.text ? b.measure("body", st.text, w, textScale) : 0)
        );
      }),
    ) +
    padGuess * 2 +
    cardTop(b) +
    b.gap * 0.5;
  const rowH = Math.min(maxRowH, Math.max(needed, rows > 1 ? maxRowH * 0.8 : maxRowH * 0.6));
  steps.forEach((st, i) => {
    const sp = spans[i % perRow];
    const y0 = a.y + Math.floor(i / perRow) * (rowH + rowGap);
    const pad = card(b, sp.x, y0, sp.w, rowH);
    const x = sp.x + pad;
    const w = sp.w - pad * 2;
    let y = y0 + pad + cardTop(b);
    const label = ctx.style.treatment.numbering === "padded" ? pad2(i + 1) : String(i + 1);
    y = b.flow(`step-${i}-num`, "metric", x, y, w, label, { scale: 0.36, color: "accent" }) + 16 * b.k;
    y =
      b.flow(`step-${i}-title`, "heading", x, y, w, st.title, {
        scale: titleScale,
        maxH: b.lineHeight("heading", titleScale) * 3 + 1,
      }) +
      12 * b.k;
    if (st.text)
      b.text(
        `step-${i}-text`,
        "body",
        { x, y, w, h: Math.max(b.lineHeight("body"), y0 + rowH - pad - y) },
        st.text,
        { scale: textScale },
      );
  });
  footer(b);
  return b.els;
};

/* ── Images ────────────────────────────────────────────────────── */
const imageText: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const s = ctx.style;
  const bleed = s.id === "editorial" || s.id === "noir" || s.treatment.imageRadius === 0;
  const src = c.image?.src ?? defaultCover(s.id);
  let tx: number;
  if (bleed) {
    const iw = Math.round(b.W * 0.45);
    b.push({
      id: uid("el"),
      kind: "image",
      slot: "image",
      frame: { x: 0, y: 0, w: iw, h: b.H },
      src,
      fit: "cover",
      alt: c.image?.alt,
    });
    tx = iw + b.gap * 1.4;
  } else {
    const sp = b.span(0, 5);
    b.push({
      id: uid("el"),
      kind: "image",
      slot: "image",
      frame: { x: sp.x, y: b.top, w: sp.w, h: b.H - b.top - b.bottom },
      src,
      fit: "cover",
      radius: s.treatment.imageRadius,
      alt: c.image?.alt,
    });
    tx = sp.x + sp.w + b.gap * 1.2;
  }
  const w = b.W - b.mx - tx;
  let y = b.top;
  if (c.eyebrow) y = b.flow("eyebrow", "eyebrow", tx, y, w, c.eyebrow) + 16;
  y =
    b.flow("title", "title", tx, y, w, c.title, { scale: 0.9, maxH: b.lineHeight("title", 0.9) * 3 + 1 }) +
    b.gap * 0.7;
  const body = bodyParagraphs(c.text, c.bullets);
  if (body.length)
    b.text("body", "body", { x: tx, y, w, h: b.H - b.bottom - y }, body, { scale: b.bodyScale(0.95) });
  return b.els;
};

const imageFull: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  b.push({
    id: uid("el"),
    kind: "image",
    slot: "image",
    frame: { x: 0, y: 0, w: b.W, h: b.H },
    src: c.image?.src ?? defaultCover(ctx.style.id),
    fit: "cover",
    alt: c.image?.alt,
  });
  const sp = b.span(0, 7);
  const pad = 48;
  const w = sp.w - pad * 2;
  const eh = c.eyebrow ? b.lineHeight("eyebrow") + 16 : 0;
  const th = Math.min(b.measure("title", c.title ?? "", w, 0.85), b.lineHeight("title", 0.85) * 3 + 1);
  const cap = c.subtitle ?? c.text;
  const ch = cap ? Math.min(b.measure("body", cap, w, 0.85), b.lineHeight("body", 0.85) * 4 + 1) + 20 : 0;
  const ph = pad * 2 + eh + th + ch;
  const py = b.H - b.bottom - ph + 24;
  b.rect({ x: sp.x, y: py, w: sp.w, h: ph }, "bg", ctx.style.treatment.radius);
  let y = py + pad;
  if (c.eyebrow) y = b.flow("eyebrow", "eyebrow", sp.x + pad, y, w, c.eyebrow) + 16;
  y = b.flow("title", "title", sp.x + pad, y, w, c.title, { scale: 0.85, maxH: th });
  if (cap)
    b.flow("subtitle", "body", sp.x + pad, y + 20, w, cap, { scale: 0.85, color: "muted", maxH: ch - 20 });
  return b.els;
};

/* ── Data: table, chart, diagram ───────────────────────────────── */
function takeawayBelow(b: Builder, a: Area, takeaway?: string): number {
  if (!takeaway) return a.bottom;
  const h = Math.min(b.measure("caption", takeaway, b.span(0, 9).w), b.lineHeight("caption") * 2 + 1);
  b.text("takeaway", "caption", { x: a.x, y: a.bottom - h, w: Math.min(a.w, b.span(0, 9).w), h }, takeaway);
  return a.bottom - h - b.gap * 0.6;
}

const table: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const a = header(b, c);
  const t = c.table ?? { header: [], rows: [] };
  const rows = t.header.length ? [t.header, ...t.rows] : t.rows;
  const cols = Math.max(1, ...rows.map((r) => r.length));
  const lens = Array.from({ length: cols }, (_, i) =>
    Math.max(4, ...rows.map((r) => Math.min(60, (r[i] ?? "").length))),
  );
  const colWidths = lens.map((l) => Math.sqrt(l));
  const bottom = takeawayBelow(b, a, c.takeaway);
  const el = {
    id: uid("el"),
    kind: "table" as const,
    slot: "table",
    frame: { x: a.x, y: a.y, w: a.w, h: bottom - a.y },
    rows,
    header: t.header.length > 0,
    colWidths,
    fontScale: b.bodyScale(1),
  };
  const g = tableGeometry(el, ctx.style, ctx.m);
  el.frame.h = Math.min(el.frame.h, Math.max(g.height, 10));
  if (g.height > bottom - a.y) el.frame.h = bottom - a.y;
  b.push(el);
  footer(b);
  return b.els;
};

const chart: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const a = header(b, c);
  const data = c.chart ?? {
    type: "column" as const,
    categories: ["A", "B", "C"],
    series: [{ name: "", values: [1, 2, 3] }],
  };
  if (c.takeaway || c.text || c.bullets?.length) {
    const left = { x: a.x, w: b.span(0, 8).w - (a.x - b.mx) };
    const right = b.span(8, 12);
    b.push({
      id: uid("el"),
      kind: "chart",
      slot: "chart",
      frame: { x: left.x, y: a.y, w: left.w, h: a.bottom - a.y },
      chart: data,
      fontScale: 1,
    });
    b.line(right.x + b.gap * 0.4, a.y, right.x + right.w, a.y, "accent", 3);
    const body = bodyParagraphs(c.takeaway ?? c.text, c.bullets);
    b.text(
      "takeaway",
      "body",
      { x: right.x + b.gap * 0.4, y: a.y + 32, w: right.w - b.gap * 0.4, h: a.bottom - a.y - 32 },
      body,
      { scale: b.bodyScale(0.9) },
    );
  } else {
    b.push({
      id: uid("el"),
      kind: "chart",
      slot: "chart",
      frame: { x: a.x, y: a.y, w: a.w, h: a.bottom - a.y },
      chart: data,
      fontScale: 1,
    });
  }
  footer(b);
  return b.els;
};

const diagram: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const a = header(b, c);
  const bottom = takeawayBelow(b, a, c.takeaway);
  const data = c.diagram ?? { variant: "flow" as const, nodes: [], edges: [] };
  b.push({
    id: uid("el"),
    kind: "diagram",
    slot: "diagram",
    frame: { x: a.x, y: a.y, w: a.w, h: bottom - a.y },
    diagram: data,
    fontScale: 1,
  });
  footer(b);
  return b.els;
};

/* ── Closing ───────────────────────────────────────────────────── */
const closing: LayoutFn = (c, ctx) => {
  const b = new Builder(ctx);
  const center = ctx.style.composition.title === "noir";
  const w = b.span(0, 10).w;
  const x = center ? b.mx + (b.cw - w) / 2 : b.mx;
  const align = center ? "center" : "left";
  const th = Math.min(b.measure("title", c.title ?? "", w, 1.4), b.lineHeight("title", 1.4) * 2 + 1);
  const sh = c.subtitle
    ? Math.min(b.measure("subtitle", c.subtitle, w), b.lineHeight("subtitle") * 2 + 1) + 32
    : 0;
  let y = (b.H - th - sh) / 2 - 40;
  if (c.eyebrow) b.flow("eyebrow", "eyebrow", x, y - b.lineHeight("eyebrow") - 24, w, c.eyebrow, { align });
  y = b.flow("title", "title", x, y, w, c.title, { scale: 1.4, align, maxH: th });
  if (c.subtitle) b.flow("subtitle", "subtitle", x, y + 32, w, c.subtitle, { align, maxH: sh - 32 });
  const contact = c.footer ?? c.text;
  if (contact) {
    const fy = b.H - b.bottom - b.lineHeight("label") * 2;
    if (!center) b.line(b.mx, fy - 32, b.W - b.mx, fy - 32, "line", ctx.style.treatment.ruleWidth);
    b.flow("footer", "label", x, fy, w, contact, { align, maxH: b.lineHeight("label") * 2 + 1 });
  }
  return b.els;
};

export const LAYOUTS: Record<Exclude<LayoutId, "freeform">, LayoutFn> = {
  title,
  section,
  "title-body": titleBody,
  "two-column": columnsLayout(2, false),
  "three-column": columnsLayout("auto", true),
  quote,
  "big-number": bigNumber,
  comparison,
  timeline,
  process: processLayout,
  "image-text": imageText,
  "image-full": imageFull,
  table,
  chart,
  diagram,
  closing,
};

export const LAYOUT_META: Record<Exclude<LayoutId, "freeform">, { name: string; description: string }> = {
  title: { name: "Титульный", description: "Название, подзаголовок, автор" },
  section: { name: "Раздел", description: "Номер и название раздела" },
  "title-body": { name: "Заголовок и текст", description: "Тезисы или абзацы" },
  "two-column": { name: "Две колонки", description: "Два блока с заголовками" },
  "three-column": { name: "Карточки", description: "3–4 нумерованных блока" },
  quote: { name: "Цитата", description: "Высказывание с автором" },
  "big-number": { name: "Крупные цифры", description: "1–6 ключевых показателей" },
  comparison: { name: "Сравнение", description: "A против B, за и против" },
  timeline: { name: "Таймлайн", description: "Этапы во времени" },
  process: { name: "Процесс", description: "Последовательные шаги" },
  "image-text": { name: "Изображение и текст", description: "Иллюстрация с пояснением" },
  "image-full": { name: "Изображение на весь слайд", description: "Фото с подписью" },
  table: { name: "Таблица", description: "Строки и столбцы" },
  chart: { name: "Диаграмма", description: "График с выводом" },
  diagram: { name: "Схема", description: "Поток, цикл или дерево" },
  closing: { name: "Финальный", description: "Спасибо и контакты" },
};
