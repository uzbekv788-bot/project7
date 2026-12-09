import type { Align, Paragraph, Run, VAlign } from "../model/types";
import { mustGlue } from "./glue";
import type { FontSpec, Measurer } from "./measure";

export type TextStyle = {
  family: string;
  weight: number;
  italic: boolean;
  size: number;
  lineHeight: number;
  tracking: number;
  uppercase: boolean;
  /** Bold weight used for **bold** runs. */
  boldWeight?: number;
  bullet?: string;
};

export type LineRun = Run & { width: number };

export type Line = {
  runs: LineRun[];
  width: number;
  /** Top of the line box relative to the text box. */
  y: number;
  /** Left offset relative to the text box (indent + alignment). */
  x: number;
  height: number;
  marker?: string;
  markerX?: number;
  paragraph: number;
};

export type TextLayout = {
  lines: Line[];
  height: number;
  /** Total content height including paragraph spacing. */
  contentHeight: number;
  /** A single word does not fit in the line width (cannot be broken). */
  wordOverflow: boolean;
  /** Content is taller than the box. */
  overflow: boolean;
  size: number;
  lineHeightPx: number;
};

type Piece = { text: string; run: Run };
type Word = {
  pieces: Piece[];
  width: number;
  parts: Word[] | null;
  breakBefore?: boolean;
  joinPrev?: boolean;
};

/** Break opportunity after the hyphen of a compound word (онлайн-|направления). */
const COMPOUND = /(?<=[\p{L}\d]{2,}-)(?=\p{L}{2,})/u;

function runFont(style: TextStyle, run: Run): FontSpec {
  return {
    family: style.family,
    weight: run.bold ? (style.boldWeight ?? Math.min(800, style.weight + 250)) : style.weight,
    italic: style.italic || !!run.italic,
    size: style.size,
  };
}

function pieceWidth(m: Measurer, style: TextStyle, p: Piece): number {
  const chars = [...p.text].length;
  return m.width(p.text, runFont(style, p.run)) + chars * style.tracking;
}

function spaceWidth(m: Measurer, style: TextStyle, run: Run): number {
  return m.width(" ", runFont(style, run)) + style.tracking;
}

/** Splits a paragraph into words (pieces keep their run formatting). */
function toWords(m: Measurer, style: TextStyle, runs: Run[]): Word[] {
  const words: Word[] = [];
  let current: Piece[] = [];
  let pendingBreak = false;
  let pendingJoin = false;
  const flush = () => {
    if (!current.length) return;
    const width = current.reduce((s, p) => s + pieceWidth(m, style, p), 0);
    words.push({
      pieces: current,
      width,
      parts: null,
      breakBefore: pendingBreak && words.length > 0,
      joinPrev: pendingJoin && words.length > 0,
    });
    pendingBreak = false;
    pendingJoin = false;
    current = [];
  };
  for (const run of runs) {
    const text = style.uppercase ? run.text.toLocaleUpperCase() : run.text;
    const tokens = text.split(/(\n| +| )/);
    for (const tok of tokens) {
      if (!tok) continue;
      if (tok === "\n") {
        flush();
        pendingBreak = true;
      } else if (/^ +$/.test(tok)) {
        flush();
      } else if (tok === " ") {
        current.push({ text: " ", run });
      } else {
        const parts = tok.split(COMPOUND);
        parts.forEach((part, i) => {
          if (i > 0) {
            flush();
            pendingJoin = true;
          }
          current.push({ text: part, run });
        });
      }
    }
  }
  flush();
  return words;
}

function wordText(w: Word): string {
  return w.pieces.map((p) => p.text).join("");
}

/** Merges words that must stay together into a single unbreakable word. */
function glueWords(m: Measurer, style: TextStyle, words: Word[]): Word[] {
  const out: Word[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = out[out.length - 1];
    if (
      prev &&
      !w.breakBefore &&
      !w.joinPrev &&
      mustGlue(wordText(prev.parts ? prev.parts[prev.parts.length - 1] : prev), wordText(w))
    ) {
      const space: Piece = { text: " ", run: prev.pieces[prev.pieces.length - 1].run };
      const parts = [...(prev.parts ?? [prev]), w];
      out[out.length - 1] = {
        pieces: [...prev.pieces, space, ...w.pieces],
        width: prev.width + spaceWidth(m, style, space.run) + w.width,
        parts,
        breakBefore: prev.breakBefore,
      };
    } else {
      out.push(w);
    }
  }
  return out;
}

type RawLine = { words: Word[]; width: number };

function breakParagraph(m: Measurer, style: TextStyle, words: Word[], maxWidth: number) {
  const lines: RawLine[] = [];
  let wordOverflow = false;
  let line: RawLine = { words: [], width: 0 };
  const push = () => {
    lines.push(line);
    line = { words: [], width: 0 };
  };
  const queue = [...words];
  while (queue.length) {
    const w = queue.shift()!;
    if (w.breakBefore && line.words.length) push();
    const sp =
      line.words.length && !w.joinPrev
        ? spaceWidth(m, style, line.words[line.words.length - 1].pieces.at(-1)!.run)
        : 0;
    if (line.width + sp + w.width <= maxWidth + 0.01) {
      line.words.push(w);
      line.width += sp + w.width;
      continue;
    }
    if (line.words.length) {
      push();
    }
    if (w.width > maxWidth + 0.01) {
      if (w.parts && w.parts.length > 1) {
        // Glued group too wide: fall back to breaking between its parts.
        queue.unshift(...w.parts.map((p, i) => (i === 0 ? { ...p, breakBefore: false } : p)));
        continue;
      }
      wordOverflow = true;
    }
    line.words.push(w);
    line.width = w.width;
  }
  if (line.words.length) push();
  return { lines, wordOverflow };
}

/** Avoids a lone short word on the last line by pulling one word down. */
function fixWidow(m: Measurer, style: TextStyle, lines: RawLine[], maxWidth: number) {
  if (lines.length < 2) return;
  const last = lines[lines.length - 1];
  const prev = lines[lines.length - 2];
  if (last.words.length !== 1 || prev.words.length < 3) return;
  if (last.words[0].joinPrev || prev.words.some((w) => w.joinPrev)) return;
  if ([...wordText(last.words[0])].length > 9) return;
  const moved = prev.words[prev.words.length - 1];
  const sp = spaceWidth(m, style, moved.pieces.at(-1)!.run);
  const newLastWidth = moved.width + sp + last.width;
  if (newLastWidth > maxWidth) return;
  prev.words.pop();
  prev.width = measureLine(m, style, prev.words);
  last.words.unshift(moved);
  last.width = newLastWidth;
}

function measureLine(m: Measurer, style: TextStyle, words: Word[]): number {
  let w = 0;
  words.forEach((word, i) => {
    if (i > 0 && !word.joinPrev) w += spaceWidth(m, style, words[i - 1].pieces.at(-1)!.run);
    w += word.width;
  });
  return w;
}

function lineRuns(m: Measurer, style: TextStyle, words: Word[]): LineRun[] {
  const runs: LineRun[] = [];
  const add = (text: string, run: Run) => {
    const last = runs[runs.length - 1];
    const width = pieceWidth(m, style, { text, run });
    if (last && sameFormat(last, run)) {
      last.text += text;
      last.width += width;
    } else {
      runs.push({ ...run, text, width });
    }
  };
  words.forEach((w, i) => {
    if (i > 0 && !w.joinPrev) add(" ", words[i - 1].pieces.at(-1)!.run);
    for (const p of w.pieces) add(p.text, p.run);
  });
  return runs;
}

function sameFormat(a: Run, b: Run): boolean {
  return (
    !!a.bold === !!b.bold &&
    !!a.italic === !!b.italic &&
    !!a.underline === !!b.underline &&
    a.color === b.color
  );
}

export function markerFor(p: Paragraph, index: number, bullet: string): string | undefined {
  if (p.list === "bullet") return bullet;
  if (p.list === "number") return `${index}.`;
  return undefined;
}

/**
 * Lays out paragraphs inside a box: word-based breaking with glue rules,
 * list markers, paragraph spacing and vertical alignment.
 */
export function layoutText(
  m: Measurer,
  paragraphs: Paragraph[],
  style: TextStyle,
  box: { w: number; h: number },
  align: Align = "left",
  vAlign: VAlign = "top",
): TextLayout {
  const lh = style.size * style.lineHeight;
  const paraGap = style.size * 0.5;
  const listGap = style.size * 0.32;
  const indent = style.size * 1.15;
  const lines: Line[] = [];
  let y = 0;
  let wordOverflow = false;
  let number = 0;

  paragraphs.forEach((p, pi) => {
    const isList = !!p.list;
    if (p.list === "number") number += 1;
    else number = 0;
    const level = p.level ?? 0;
    const left = isList ? indent * (1 + level) : 0;
    const maxWidth = Math.max(1, box.w - left);
    const glued = glueWords(m, style, toWords(m, style, p.runs));
    const res = breakParagraph(m, style, glued, maxWidth);
    if (res.wordOverflow) wordOverflow = true;
    fixWidow(m, style, res.lines, maxWidth);

    if (pi > 0) {
      const prevList = !!paragraphs[pi - 1].list;
      y += isList && prevList ? listGap : paraGap;
    }
    const rawLines = res.lines.length ? res.lines : [{ words: [], width: 0 }];
    rawLines.forEach((rl, li) => {
      const avail = maxWidth;
      const offset = align === "center" ? (avail - rl.width) / 2 : align === "right" ? avail - rl.width : 0;
      const marker = li === 0 && isList ? markerFor(p, number, style.bullet ?? "•") : undefined;
      lines.push({
        runs: lineRuns(m, style, rl.words),
        width: rl.width,
        y,
        x: left + offset,
        height: lh,
        marker,
        markerX: marker ? left - indent : undefined,
        paragraph: pi,
      });
      y += lh;
    });
  });

  const contentHeight = y;
  const free = box.h - contentHeight;
  if (free > 0 && vAlign !== "top") {
    const shift = vAlign === "middle" ? free / 2 : free;
    for (const l of lines) l.y += shift;
  }
  return {
    lines,
    height: Math.max(box.h, contentHeight),
    contentHeight,
    wordOverflow,
    overflow: contentHeight > box.h + 0.5 || wordOverflow,
    size: style.size,
    lineHeightPx: lh,
  };
}
