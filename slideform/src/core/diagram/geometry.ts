import type { DiagramData } from "../model/types";
import { parseInline } from "../model/rich";
import { layoutText, type TextLayout, type TextStyle } from "../text/layout";
import type { Measurer } from "../text/measure";

export type DiagramNodeBox = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  text: TextLayout;
  textBox: { x: number; y: number; w: number; h: number };
};
export type DiagramEdge = { d: string; arrow: string; label?: { x: number; y: number; text: string } };
export type DiagramGeometry = { nodes: DiagramNodeBox[]; edges: DiagramEdge[]; overflow: boolean };

const PAD = 0.7; // node padding in em
export const DIAGRAM_TEXT_SCALE = 1.08;

function placeNodes(data: DiagramData, box: { w: number; h: number }, size: number) {
  const n = data.nodes.length;
  const gap = size * 2.2;
  const pos = new Map<string, { x: number; y: number; w: number; h: number }>();

  if (data.variant === "cycle") {
    const nodeW = Math.min(box.w * 0.26, size * 11);
    const nodeH = Math.min(box.h * 0.22, size * 4.5);
    const rx = (box.w - nodeW) / 2;
    const ry = (box.h - nodeH) / 2;
    data.nodes.forEach((node, i) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
      pos.set(node.id, { x: rx + rx * Math.cos(a), y: ry + ry * Math.sin(a), w: nodeW, h: nodeH });
    });
    return pos;
  }

  if (data.variant === "tree") {
    // Levels by BFS from nodes without incoming edges.
    const incoming = new Set(data.edges.map((e) => e.to));
    const roots = data.nodes.filter((nd) => !incoming.has(nd.id));
    const level = new Map<string, number>();
    const queue = (roots.length ? roots : [data.nodes[0]]).map((r) => r.id);
    queue.forEach((id) => level.set(id, 0));
    while (queue.length) {
      const id = queue.shift()!;
      for (const e of data.edges.filter((ed) => ed.from === id)) {
        if (!level.has(e.to)) {
          level.set(e.to, level.get(id)! + 1);
          queue.push(e.to);
        }
      }
    }
    data.nodes.forEach((nd) => level.has(nd.id) || level.set(nd.id, 0));
    const levels = Math.max(...level.values()) + 1;
    const rowH = box.h / levels;
    const nodeH = Math.min(rowH - gap * 0.8, size * 4.2);
    for (let l = 0; l < levels; l++) {
      const row = data.nodes.filter((nd) => level.get(nd.id) === l);
      const nodeW = Math.min((box.w - gap * (row.length - 1)) / row.length, size * 12);
      const total = nodeW * row.length + gap * (row.length - 1);
      row.forEach((nd, i) =>
        pos.set(nd.id, {
          x: (box.w - total) / 2 + i * (nodeW + gap),
          y: l * rowH + (rowH - nodeH) / 2,
          w: nodeW,
          h: nodeH,
        }),
      );
    }
    return pos;
  }

  // flow: one row, or two rows when there are many nodes
  const rows = n > 5 ? 2 : 1;
  const perRow = Math.ceil(n / rows);
  const nodeW = (box.w - gap * (perRow - 1)) / perRow;
  const rowGap = size * 2.4;
  const nodeH = Math.min((box.h - rowGap * (rows - 1)) / rows, Math.max(size * 5.5, box.h * 0.42));
  const totalH = nodeH * rows + rowGap * (rows - 1);
  data.nodes.forEach((nd, i) => {
    const r = Math.floor(i / perRow);
    const c = i % perRow;
    pos.set(nd.id, {
      x: c * (nodeW + gap),
      y: (box.h - totalH) / 2 + r * (nodeH + rowGap),
      w: nodeW,
      h: nodeH,
    });
  });
  return pos;
}

function anchor(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
) {
  // Point on the border of `a` facing the centre of `b`.
  const ax = a.x + a.w / 2;
  const ay = a.y + a.h / 2;
  const dx = b.x + b.w / 2 - ax;
  const dy = b.y + b.h / 2 - ay;
  const tx = dx === 0 ? Infinity : a.w / 2 / Math.abs(dx);
  const ty = dy === 0 ? Infinity : a.h / 2 / Math.abs(dy);
  const t = Math.min(tx, ty);
  return { x: ax + dx * t, y: ay + dy * t };
}

export function diagramGeometry(
  data: DiagramData,
  box: { w: number; h: number },
  textStyle: TextStyle,
  m: Measurer,
  minScale = 0.7,
): DiagramGeometry {
  const pos = placeNodes(data, box, textStyle.size);
  let overflow = false;
  const nodes: DiagramNodeBox[] = data.nodes.map((nd) => {
    const p = pos.get(nd.id)!;
    const pad = textStyle.size * PAD;
    const textBox = { x: p.x + pad, y: p.y + pad * 0.6, w: p.w - pad * 2, h: p.h - pad * 1.2 };
    let text: TextLayout | null = null;
    for (let s = 1; s >= minScale - 1e-6; s -= 0.05) {
      const st = { ...textStyle, size: textStyle.size * s };
      text = layoutText(m, [{ runs: parseInline(nd.label) }], st, textBox, "center", "middle");
      if (!text.overflow) break;
    }
    if (text!.overflow) overflow = true;
    return { id: nd.id, ...p, text: text!, textBox };
  });

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const arrowSize = textStyle.size * 0.45;
  const edges: DiagramEdge[] = [];
  for (const e of data.edges) {
    const a = byId.get(e.from);
    const b = byId.get(e.to);
    if (!a || !b) continue;
    const p1 = anchor(a, b);
    const p2 = anchor(b, a);
    const len = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
    const ux = (p2.x - p1.x) / len;
    const uy = (p2.y - p1.y) / len;
    const gap = textStyle.size * 0.35;
    const s = { x: p1.x + ux * gap, y: p1.y + uy * gap };
    const t = { x: p2.x - ux * gap, y: p2.y - uy * gap };
    const base = { x: t.x - ux * arrowSize, y: t.y - uy * arrowSize };
    const nx = -uy * arrowSize * 0.55;
    const ny = ux * arrowSize * 0.55;
    edges.push({
      d: `M${s.x.toFixed(1)} ${s.y.toFixed(1)} L${base.x.toFixed(1)} ${base.y.toFixed(1)}`,
      arrow: `M${t.x.toFixed(1)} ${t.y.toFixed(1)} L${(base.x + nx).toFixed(1)} ${(base.y + ny).toFixed(1)} L${(base.x - nx).toFixed(1)} ${(base.y - ny).toFixed(1)} Z`,
      label: e.label
        ? { x: (s.x + t.x) / 2, y: (s.y + t.y) / 2 - textStyle.size * 0.6, text: e.label }
        : undefined,
    });
  }
  return { nodes, edges, overflow };
}
