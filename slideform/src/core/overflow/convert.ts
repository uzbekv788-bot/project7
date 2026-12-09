import type { LayoutId, SlideContent } from "../model/types";

const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" — ");

/** Ordered list of roomier layouts to try when content does not fit. */
export const ALTERNATIVES: Partial<Record<LayoutId, LayoutId[]>> = {
  "three-column": ["two-column", "title-body"],
  "two-column": ["title-body"],
  comparison: ["two-column", "title-body"],
  timeline: ["process", "title-body"],
  process: ["title-body"],
  "big-number": ["title-body"],
  quote: ["title-body"],
};

/** Converts content between layouts (null when it is not meaningful). */
export function convertContent(c: SlideContent, from: LayoutId, to: LayoutId): SlideContent | null {
  if (to === "two-column") {
    if (!c.columns || c.columns.length !== 2) return null;
    return c;
  }
  if (to === "process" && from === "timeline") {
    return {
      ...c,
      steps: c.steps?.map((s) => ({ title: s.date ? `${s.date}: ${s.title}` : s.title, text: s.text })),
    };
  }
  if (to === "title-body") {
    const base = { eyebrow: c.eyebrow, title: c.title, subtitle: c.subtitle };
    if (c.columns?.length) {
      const bullets: string[] = [];
      for (const col of c.columns) {
        const lead = col.heading ? `**${col.heading}**` : undefined;
        if (col.text) bullets.push(join(lead, col.text));
        else if (lead && !col.bullets?.length) bullets.push(lead);
        col.bullets?.forEach((b, i) => bullets.push(i === 0 && !col.text && lead ? join(lead, b) : b));
      }
      return { ...base, text: c.text, bullets };
    }
    if (c.steps?.length) {
      return {
        ...base,
        bullets: c.steps.map((s) => join(`**${s.date ? `${s.date}, ` : ""}${s.title}**`, s.text)),
      };
    }
    if (c.metrics?.length) {
      return { ...base, bullets: c.metrics.map((m) => join(`**${m.value}**`, m.label, m.note)) };
    }
    if (c.quote) {
      return {
        ...base,
        text: `«${c.quote.text}»${c.quote.author ? `\n${c.quote.author}${c.quote.role ? `, ${c.quote.role}` : ""}` : ""}`,
      };
    }
    return null;
  }
  return null;
}

function sentences(text: string): string[] {
  return (
    text
      .match(/[^.!?…]+[.!?…]+["»”)]*\s*|[^.!?…]+$/g)
      ?.map((s) => s.trim())
      .filter(Boolean) ?? [text]
  );
}

export type Split = { first: SlideContent; rest: SlideContent; restLayout: LayoutId; k?: number; n?: number };

/**
 * Candidate splits of the material, from "keep the most on this slide" to "keep the least".
 * Splitting only happens on paragraph, list item, row or step boundaries (sentences as a last resort).
 */
export function splitCandidates(c: SlideContent, layout: LayoutId, continued: string): Split[] {
  const cont = { eyebrow: c.eyebrow, title: c.title ? `${c.title} ${continued}` : undefined };
  const out: Split[] = [];
  const range = (n: number) => Array.from({ length: Math.max(0, n - 1) }, (_, i) => n - 1 - i); // n-1 … 1

  if (c.bullets && c.bullets.length > 1) {
    for (const k of range(c.bullets.length)) {
      out.push({
        first: { ...c, bullets: c.bullets.slice(0, k) },
        rest: { ...cont, bullets: c.bullets.slice(k) },
        restLayout: layout === "image-text" || layout === "chart" ? "title-body" : layout,
        k,
        n: c.bullets.length,
      });
    }
    if (c.text)
      out.push({
        first: { ...c, bullets: undefined },
        rest: { ...cont, bullets: c.bullets },
        restLayout: "title-body",
      });
    return out;
  }
  if (c.text) {
    let parts = c.text.split(/\n+/).filter((p) => p.trim());
    if (parts.length < 2) parts = sentences(c.text);
    for (const k of range(parts.length)) {
      out.push({
        first: { ...c, text: parts.slice(0, k).join("\n") },
        rest: { ...cont, text: parts.slice(k).join("\n") },
        restLayout: layout === "image-text" ? "title-body" : layout,
        k,
        n: parts.length,
      });
    }
    return out;
  }
  if (c.steps && c.steps.length > 1) {
    for (const k of range(c.steps.length))
      out.push({
        first: { ...c, steps: c.steps.slice(0, k) },
        rest: { ...cont, steps: c.steps.slice(k) },
        restLayout: layout,
        k,
        n: c.steps!.length,
      });
    return out;
  }
  if (c.table && c.table.rows.length > 1) {
    for (const k of range(c.table.rows.length)) {
      out.push({
        first: {
          ...c,
          takeaway: undefined,
          table: { header: c.table.header, rows: c.table.rows.slice(0, k) },
        },
        rest: {
          ...cont,
          takeaway: c.takeaway,
          table: { header: c.table.header, rows: c.table.rows.slice(k) },
        },
        restLayout: layout,
        k,
        n: c.table!.rows.length,
      });
    }
    return out;
  }
  if (c.metrics && c.metrics.length > 1) {
    for (const k of range(c.metrics.length))
      out.push({
        first: { ...c, metrics: c.metrics.slice(0, k) },
        rest: { ...cont, metrics: c.metrics.slice(k) },
        restLayout: layout,
        k,
        n: c.metrics!.length,
      });
    return out;
  }
  if (c.takeaway && (c.chart || c.diagram)) {
    out.push({
      first: { ...c, takeaway: undefined },
      rest: { ...cont, text: c.takeaway },
      restLayout: "title-body",
    });
  }
  return out;
}

/** Item limits beyond which a layout cannot show all material (never drop items silently). */
export function withinCapacity(layout: LayoutId, c: SlideContent): boolean {
  switch (layout) {
    case "timeline":
      return (c.steps?.length ?? 0) <= 7;
    case "process":
      return (c.steps?.length ?? 0) <= 8;
    case "three-column":
      return (c.columns?.length ?? 0) <= 4;
    case "two-column":
    case "comparison":
      return (c.columns?.length ?? 0) <= 2;
    case "big-number":
      return (c.metrics?.length ?? 0) <= 6;
    default:
      return true;
  }
}
