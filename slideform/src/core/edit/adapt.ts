import { parseInline } from "../model/rich";
import type { ChartData, LayoutId, SlideContent } from "../model/types";
import { convertContent } from "../overflow/convert";

type Item = { title: string; text?: string };

/** "**Head** — tail" / "Head: tail" → {title, text}. */
function splitItem(s: string): Item {
  const bold = s.match(/^\*\*(.+?)\*\*\s*(?:[—–:-]\s*)?(.*)$/);
  if (bold) return { title: bold[1], text: bold[2] || undefined };
  const dash = s.match(/^(.{2,60}?)\s+[—–]\s+(.+)$/) ?? s.match(/^([^:]{2,60}):\s+(.+)$/);
  if (dash) return { title: dash[1], text: dash[2] };
  return { title: s };
}

const plain = (s: string) =>
  parseInline(s)
    .map((r) => r.text)
    .join("");

/** All list-like material of a slide as uniform items, in reading order. */
function items(c: SlideContent): Item[] {
  if (c.steps?.length)
    return c.steps.map((s) => ({ title: s.date ? `${s.date}: ${s.title}` : s.title, text: s.text }));
  if (c.columns?.length)
    return c.columns.map((col) => ({
      title: col.heading ?? "",
      text: [col.text, ...(col.bullets ?? [])].filter(Boolean).join("\n") || undefined,
    }));
  if (c.metrics?.length)
    return c.metrics.map((m) => ({ title: m.value, text: [m.label, m.note].filter(Boolean).join(". ") }));
  if (c.bullets?.length) return c.bullets.map(splitItem);
  if (c.table?.rows.length)
    return c.table.rows.map((r) => ({ title: r[0] ?? "", text: r.slice(1).join(", ") || undefined }));
  if (c.diagram?.nodes.length) return c.diagram.nodes.map((n) => ({ title: n.label }));
  if (c.text) return c.text.split(/\n+/).filter(Boolean).map(splitItem);
  return [];
}

function chunk<T>(list: T[], n: number): T[][] {
  const out: T[][] = Array.from({ length: n }, () => []);
  const per = Math.ceil(list.length / n);
  list.forEach((x, i) => out[Math.min(n - 1, Math.floor(i / per))].push(x));
  return out.filter((g) => g.length);
}

const NUM = /^[^\d-]*(-?\d[\d\s]*(?:[.,]\d+)?)/;
function numberOf(s: string): number | undefined {
  const m = plain(s).match(NUM);
  if (!m) return undefined;
  const v = Number(m[1].replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(v) ? v : undefined;
}

function chartFrom(c: SlideContent): ChartData | undefined {
  if (c.metrics?.length) {
    const vals = c.metrics.map((m) => numberOf(m.value));
    if (vals.every((v) => v !== undefined))
      return {
        type: "column",
        categories: c.metrics.map((m) => plain(m.label)),
        series: [{ name: c.title ?? "", values: vals as number[] }],
      };
  }
  if (c.table && c.table.rows.length) {
    const col = c.table.rows[0].findIndex((cell, i) => i > 0 && numberOf(cell) !== undefined);
    if (col > 0)
      return {
        type: "column",
        categories: c.table.rows.map((r) => plain(r[0] ?? "")),
        series: [
          { name: c.table.header[col] ?? "", values: c.table.rows.map((r) => numberOf(r[col] ?? "") ?? 0) },
        ],
      };
  }
  const its = items(c);
  const vals = its.map((i) => numberOf(i.title) ?? numberOf(i.text ?? ""));
  if (its.length >= 2 && vals.every((v) => v !== undefined))
    return {
      type: "column",
      categories: its.map((i) => plain(i.text ?? i.title)),
      series: [{ name: c.title ?? "", values: vals as number[] }],
    };
  return undefined;
}

/**
 * Prepares content for a layout chosen by the user: derives the fields the layout reads
 * from whatever material the slide already has. Existing fields are kept (non-destructive),
 * so switching back restores the original structure.
 */
export function adaptContent(c: SlideContent, from: LayoutId, to: LayoutId): SlideContent {
  const out: SlideContent = structuredClone(c);
  const its = items(c);
  switch (to) {
    case "title-body":
      if (!c.text && !c.bullets?.length) {
        const conv = convertContent(c, from, "title-body");
        if (conv) Object.assign(out, { text: conv.text, bullets: conv.bullets });
        else if (its.length) out.bullets = its.map((i) => (i.text ? `**${i.title}** — ${i.text}` : i.title));
      }
      break;
    case "two-column":
    case "comparison":
    case "three-column": {
      const n = to === "three-column" ? 3 : 2;
      const cols = c.columns ?? [];
      if (cols.length !== n && its.length) {
        if (its.length <= (to === "three-column" ? 4 : 2) && its.length >= 2)
          out.columns = its.map((i) => ({ heading: i.title, text: i.text }));
        else
          out.columns = chunk(its, n).map((g) => ({
            bullets: g.map((i) => (i.text ? `**${i.title}** — ${i.text}` : i.title)),
          }));
      }
      break;
    }
    case "timeline":
    case "process": {
      const max = to === "timeline" ? 7 : 8;
      if (!c.steps?.length && its.length)
        out.steps = its.slice(0, max).map((i) => ({ title: i.title, text: i.text }));
      if (out.steps && out.steps.length > max) {
        const rest = out.steps.slice(max - 1);
        out.steps = [
          ...out.steps.slice(0, max - 1),
          {
            title: rest[0].title,
            text: rest
              .map((r, k) => (k ? r.title : r.text))
              .filter(Boolean)
              .join("; "),
          },
        ];
      }
      break;
    }
    case "big-number":
      if (!c.metrics?.length) {
        const withNum = its.filter(
          (i) => numberOf(i.title) !== undefined || numberOf(i.text ?? "") !== undefined,
        );
        const src = (withNum.length ? withNum : its).slice(0, 4);
        if (src.length)
          out.metrics = src.map((i) =>
            numberOf(i.title) !== undefined
              ? { value: plain(i.title), label: i.text ?? "" }
              : { value: plain(i.title), label: i.text ?? "" },
          );
      }
      if (out.metrics && out.metrics.length > 6) out.metrics = out.metrics.slice(0, 6);
      break;
    case "quote":
      if (!c.quote) {
        const t = c.text ?? its[0]?.text ?? its[0]?.title ?? c.subtitle ?? c.title ?? "";
        out.quote = { text: plain(t) };
      }
      break;
    case "table":
      if (!c.table) {
        if (c.metrics?.length)
          out.table = { header: ["", ""], rows: c.metrics.map((m) => [m.label, m.value]) };
        else if (its.length) out.table = { header: ["", ""], rows: its.map((i) => [i.title, i.text ?? ""]) };
        if (out.table && !out.table.header.some(Boolean)) out.table.header = [];
      }
      break;
    case "chart":
      if (!c.chart) {
        const ch = chartFrom(c);
        if (ch) out.chart = ch;
      }
      break;
    case "diagram":
      if (!c.diagram && its.length) {
        const nodes = its.slice(0, 7).map((i, k) => ({ id: `n${k + 1}`, label: plain(i.title) }));
        out.diagram = {
          variant: "flow",
          nodes,
          edges: nodes.slice(1).map((n, k) => ({ from: nodes[k].id, to: n.id })),
        };
      }
      break;
    case "image-text":
      if (!c.text && !c.bullets?.length && its.length)
        out.bullets = its.map((i) => (i.text ? `**${i.title}** — ${i.text}` : i.title));
      break;
  }
  return out;
}
