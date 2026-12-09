import type { JSONContent } from "@tiptap/core";
import type { Color, Paragraph, Run } from "@/core/model/types";

type Mark = { type: string; attrs?: Record<string, unknown> };

function runToNode(r: Run): JSONContent {
  const marks: Mark[] = [];
  if (r.bold) marks.push({ type: "bold" });
  if (r.italic) marks.push({ type: "italic" });
  if (r.underline) marks.push({ type: "underline" });
  if (r.color) marks.push({ type: "tokenColor", attrs: { color: r.color } });
  return { type: "text", text: r.text, ...(marks.length ? { marks } : {}) };
}

function para(p: Paragraph): JSONContent {
  const content = p.runs.filter((r) => r.text).map(runToNode);
  return { type: "paragraph", ...(content.length ? { content } : {}) };
}

/** Model paragraphs → Tiptap document (lists become bullet/ordered lists, level 1 nests). */
export function paragraphsToDoc(ps: Paragraph[]): JSONContent {
  const out: JSONContent[] = [];
  let i = 0;
  while (i < ps.length) {
    const p = ps[i];
    if (!p.list) {
      out.push(para(p));
      i++;
      continue;
    }
    const type = p.list === "number" ? "orderedList" : "bulletList";
    const items: JSONContent[] = [];
    while (i < ps.length && ps[i].list === p.list) {
      const item: JSONContent = { type: "listItem", content: [para(ps[i])] };
      i++;
      const nested: JSONContent[] = [];
      while (i < ps.length && ps[i].list && ps[i].level === 1) {
        nested.push({ type: "listItem", content: [para(ps[i])] });
        i++;
      }
      if (nested.length) item.content!.push({ type: "bulletList", content: nested });
      items.push(item);
    }
    out.push({ type, content: items });
  }
  if (!out.length) out.push({ type: "paragraph" });
  return { type: "doc", content: out };
}

function runsOf(node: JSONContent): Run[] {
  const runs: Run[] = [];
  for (const c of node.content ?? []) {
    if (c.type === "hardBreak") {
      runs.push({ text: "\n" });
      continue;
    }
    if (c.type !== "text" || !c.text) continue;
    const r: Run = { text: c.text };
    for (const m of c.marks ?? []) {
      if (m.type === "bold") r.bold = true;
      else if (m.type === "italic") r.italic = true;
      else if (m.type === "underline") r.underline = true;
      else if (m.type === "tokenColor" && m.attrs?.color) r.color = m.attrs.color as Color;
    }
    const prev = runs[runs.length - 1];
    if (prev && !prev.text.endsWith("\n") && sameMarks(prev, r)) prev.text += r.text;
    else runs.push(r);
  }
  // Soft line breaks are not part of the model: they become spaces.
  return runs.map((r) => ({ ...r, text: r.text.replace(/\n/g, " ") })).filter((r) => r.text);
}

const sameMarks = (a: Run, b: Run) =>
  !!a.bold === !!b.bold &&
  !!a.italic === !!b.italic &&
  !!a.underline === !!b.underline &&
  a.color === b.color;

/** Tiptap document → model paragraphs. */
export function docToParagraphs(doc: JSONContent): Paragraph[] {
  const out: Paragraph[] = [];
  const walkList = (list: JSONContent, level: 0 | 1) => {
    const kind = list.type === "orderedList" ? "number" : "bullet";
    for (const item of list.content ?? []) {
      for (const child of item.content ?? []) {
        if (child.type === "paragraph")
          out.push({ runs: runsOf(child), list: kind, ...(level ? { level } : {}) });
        else if (child.type === "bulletList" || child.type === "orderedList") walkList(child, 1);
      }
    }
  };
  for (const node of doc.content ?? []) {
    if (node.type === "paragraph") out.push({ runs: runsOf(node) });
    else if (node.type === "bulletList" || node.type === "orderedList") walkList(node, 0);
  }
  // Drop trailing empty paragraphs; keep at least one.
  while (out.length > 1 && !out[out.length - 1].runs.length) out.pop();
  return out;
}
