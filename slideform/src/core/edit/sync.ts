import { runsToInline } from "../model/rich";
import type { Paragraph, SlideContent, SlideElement } from "../model/types";

const inline = (ps: Paragraph[]) => ps.map((p) => runsToInline(p.runs)).join("\n");
const isEmpty = (s: string) => !s.trim();

/** Splits a body block into lead text (non-list paragraphs) and list items. */
function textAndBullets(ps: Paragraph[]): { text?: string; bullets?: string[] } {
  const text = ps.filter((p) => !p.list).map((p) => runsToInline(p.runs));
  const bullets = ps.filter((p) => p.list).map((p) => runsToInline(p.runs));
  return {
    text: text.length && !text.every(isEmpty) ? text.join("\n") : undefined,
    bullets: bullets.length ? bullets : undefined,
  };
}

const opt = (s: string) => (isEmpty(s) ? undefined : s);

/**
 * Writes an edited element back into the slide's semantic content, so that changing
 * the layout or style later re-flows the user's text instead of the original one.
 * Returns false when the slot is not mapped (decor, page numbers, free elements).
 */
export function writeSlot(content: SlideContent, el: SlideElement): boolean {
  const slot = el.slot;
  if (!slot) return false;

  if (el.kind === "table" && slot === "table") {
    const [header, ...rows] = el.header ? el.rows : [[], ...el.rows];
    content.table = { header: el.header ? header : [], rows };
    return true;
  }
  if (el.kind === "chart" && slot === "chart") {
    content.chart = structuredClone(el.chart);
    return true;
  }
  if (el.kind === "diagram" && slot === "diagram") {
    content.diagram = structuredClone(el.diagram);
    return true;
  }
  if (el.kind === "image" && slot === "image") {
    content.image = { src: el.src, alt: el.alt };
    return true;
  }
  if (el.kind !== "text") return false;

  const ps = el.paragraphs;
  const s = inline(ps);
  switch (slot) {
    case "title":
    case "subtitle":
    case "eyebrow":
    case "footer":
    case "takeaway":
      content[slot] = opt(s);
      return true;
    case "body": {
      const tb = textAndBullets(ps);
      content.text = tb.text;
      content.bullets = tb.bullets;
      return true;
    }
    case "quote":
      content.quote = { ...(content.quote ?? { text: "" }), text: s };
      return true;
    case "quote-author":
    case "quote-role":
      if (!content.quote) return false;
      content.quote[slot === "quote-author" ? "author" : "role"] = opt(s);
      return true;
  }

  let m: RegExpMatchArray | null;
  if ((m = slot.match(/^col-(\d+)-(heading|body)$/)) && content.columns?.[+m[1]]) {
    const col = content.columns[+m[1]];
    if (m[2] === "heading") col.heading = opt(s);
    else Object.assign(col, textAndBullets(ps));
    return true;
  }
  if ((m = slot.match(/^metric-(\d+)-(value|label|note)$/)) && content.metrics?.[+m[1]]) {
    const mt = content.metrics[+m[1]];
    if (m[2] === "note") mt.note = opt(s);
    else mt[m[2] as "value" | "label"] = s;
    return true;
  }
  if ((m = slot.match(/^step-(\d+)-(title|text|date)$/)) && content.steps?.[+m[1]]) {
    const st = content.steps[+m[1]];
    if (m[2] === "title") st.title = s;
    else st[m[2] as "text" | "date"] = opt(s);
    return true;
  }
  return false;
}
