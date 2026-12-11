import type { Frame } from "../model/types";

export type Box = { x: number; y: number; w: number; h: number };
export type Guide = { axis: "x" | "y"; pos: number; from: number; to: number };
export type Handle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

type Line = { pos: number; from: number; to: number };

/** Alignment lines (edges and centre) of the slide and of the other elements. */
function targetLines(axis: "x" | "y", others: Box[], slide: { w: number; h: number }): Line[] {
  const len = axis === "x" ? slide.h : slide.w;
  const out: Line[] = [];
  const extent = axis === "x" ? slide.w : slide.h;
  for (const p of [0, extent / 2, extent]) out.push({ pos: p, from: 0, to: len });
  for (const o of others) {
    const [pos, size, from, to] = axis === "x" ? [o.x, o.w, o.y, o.y + o.h] : [o.y, o.h, o.x, o.x + o.w];
    for (const p of [pos, pos + size / 2, pos + size]) out.push({ pos: p, from, to });
  }
  return out;
}

/** Nearest distance from any of `values` to any target line, within threshold. */
function nearest(values: number[], lines: Line[], th: number): number | null {
  let best: number | null = null;
  for (const v of values)
    for (const l of lines) {
      const d = l.pos - v;
      if (Math.abs(d) <= th && (best === null || Math.abs(d) < Math.abs(best))) best = d;
    }
  return best;
}

function guidesFor(axis: "x" | "y", values: number[], box: Box, lines: Line[]): Guide[] {
  const span = axis === "x" ? [box.y, box.y + box.h] : [box.x, box.x + box.w];
  const out: Guide[] = [];
  const seen = new Set<string>();
  for (const v of values)
    for (const l of lines)
      if (Math.abs(l.pos - v) < 0.5) {
        const key = `${axis}${Math.round(l.pos)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ axis, pos: l.pos, from: Math.min(span[0], l.from), to: Math.max(span[1], l.to) });
      }
  return out;
}

/** Snaps a moving box to alignment lines. Returns the corrected box and guides to draw. */
export function snapMove(
  box: Box,
  others: Box[],
  slide: { w: number; h: number },
  th = 6,
): { box: Box; guides: Guide[] } {
  const xs = [box.x, box.x + box.w / 2, box.x + box.w];
  const ys = [box.y, box.y + box.h / 2, box.y + box.h];
  const dx = nearest(xs, targetLines("x", others, slide), th) ?? 0;
  const dy = nearest(ys, targetLines("y", others, slide), th) ?? 0;
  const moved = { x: box.x + dx, y: box.y + dy, w: box.w, h: box.h };
  const mx = [moved.x, moved.x + moved.w / 2, moved.x + moved.w];
  const my = [moved.y, moved.y + moved.h / 2, moved.y + moved.h];
  return {
    box: moved,
    guides: [
      ...guidesFor("x", mx, moved, targetLines("x", others, slide)),
      ...guidesFor("y", my, moved, targetLines("y", others, slide)),
    ],
  };
}

/** Snaps only the edges that a resize handle moves. */
export function snapResize(
  box: Box,
  handle: Handle,
  others: Box[],
  slide: { w: number; h: number },
  th = 6,
): { box: Box; guides: Guide[] } {
  let { x, y, w, h } = box;
  const tx = targetLines("x", others, slide);
  const ty = targetLines("y", others, slide);
  if (handle.includes("e")) {
    const d = nearest([x + w], tx, th);
    if (d !== null) w += d;
  }
  if (handle.includes("w")) {
    const d = nearest([x], tx, th);
    if (d !== null) {
      x += d;
      w -= d;
    }
  }
  if (handle.includes("s")) {
    const d = nearest([y + h], ty, th);
    if (d !== null) h += d;
  }
  if (handle.includes("n")) {
    const d = nearest([y], ty, th);
    if (d !== null) {
      y += d;
      h -= d;
    }
  }
  const moved = { x, y, w, h };
  const xs = [x, x + w / 2, x + w];
  const ys = [y, y + h / 2, y + h];
  return {
    box: moved,
    guides: [...guidesFor("x", xs, moved, tx), ...guidesFor("y", ys, moved, ty)],
  };
}

/** Resizes a box by a pointer delta from one handle. Shift keeps the ratio, Alt scales around the centre. */
export function resizeBox(
  start: Box,
  handle: Handle,
  dx: number,
  dy: number,
  opts: { keepRatio?: boolean; fromCenter?: boolean; min?: number } = {},
): Box {
  const min = opts.min ?? 8;
  const ratio = start.w / start.h;
  let left = start.x;
  let right = start.x + start.w;
  let top = start.y;
  let bottom = start.y + start.h;
  if (handle.includes("e")) right += dx;
  if (handle.includes("w")) left += dx;
  if (handle.includes("s")) bottom += dy;
  if (handle.includes("n")) top += dy;
  if (opts.fromCenter) {
    const cx = start.x + start.w / 2;
    const cy = start.y + start.h / 2;
    const hw = Math.max(Math.abs(right - cx), Math.abs(cx - left));
    const hh = Math.max(Math.abs(bottom - cy), Math.abs(cy - top));
    left = cx - hw;
    right = cx + hw;
    top = cy - hh;
    bottom = cy + hh;
  }
  let w = Math.max(min, right - left);
  let h = Math.max(min, bottom - top);
  if (opts.keepRatio && (handle.length === 2 || handle === "e" || handle === "w")) {
    if (handle.length === 2) {
      if (w / h > ratio) h = w / ratio;
      else w = h * ratio;
    } else {
      h = w / ratio;
    }
  }
  const x = opts.fromCenter ? start.x + start.w / 2 - w / 2 : handle.includes("w") ? right - w : left;
  const y = opts.fromCenter ? start.y + start.h / 2 - h / 2 : handle.includes("n") ? bottom - h : top;
  return { x, y, w, h };
}

export function boxOf(f: Frame): Box {
  return { x: f.x, y: f.y, w: f.w, h: f.h };
}
