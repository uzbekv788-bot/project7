import type { TableElement } from "../model/types";
import { parseInline } from "../model/rich";
import type { Style } from "../styles/types";
import { layoutText, type TextLayout } from "../text/layout";
import type { Measurer } from "../text/measure";
import { textStyleFor } from "../text/style";

export type TableCellBox = { x: number; w: number; text: TextLayout };
export type TableRowBox = { y: number; h: number; header: boolean; cells: TableCellBox[] };
export type TableGeometry = {
  rows: TableRowBox[];
  height: number;
  overflow: boolean;
  padX: number;
  padY: number;
};

export const TABLE_TEXT_SCALE = 0.9;

export function normalizedWidths(el: Pick<TableElement, "colWidths" | "rows">, total: number): number[] {
  const cols = Math.max(1, ...el.rows.map((r) => r.length));
  const ws = Array.from({ length: cols }, (_, i) => el.colWidths[i] ?? 1);
  const sum = ws.reduce((a, b) => a + b, 0) || 1;
  return ws.map((w) => (w / sum) * total);
}

export function tableGeometry(
  el: TableElement,
  style: Style,
  m: Measurer,
  scale = el.fontScale,
): TableGeometry {
  const bodyStyle = textStyleFor(style, "body", scale * TABLE_TEXT_SCALE);
  const headStyle = { ...bodyStyle, weight: Math.max(600, bodyStyle.weight + 200) };
  const padX = bodyStyle.size * 0.7;
  const padY = bodyStyle.size * 0.5;
  const widths = normalizedWidths(el, el.frame.w);
  const rows: TableRowBox[] = [];
  let y = 0;
  let overflow = false;
  el.rows.forEach((row, ri) => {
    const header = el.header && ri === 0;
    let x = 0;
    const cells = widths.map((w, ci) => {
      const text = layoutText(m, [{ runs: parseInline(row[ci] ?? "") }], header ? headStyle : bodyStyle, {
        w: w - padX * 2,
        h: 1e6,
      });
      if (text.wordOverflow) overflow = true;
      const cell = { x, w, text };
      x += w;
      return cell;
    });
    const h = Math.max(...cells.map((c) => c.text.contentHeight)) + padY * 2;
    rows.push({ y, h, header, cells });
    y += h;
  });
  if (y > el.frame.h + 0.5) overflow = true;
  return { rows, height: y, overflow, padX, padY };
}
