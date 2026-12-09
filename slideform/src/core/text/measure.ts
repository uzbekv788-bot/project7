export type FontSpec = { family: string; weight: number; italic: boolean; size: number };

export interface Measurer {
  /** Advance width of `text` (no letter spacing) in slide units. */
  width(text: string, font: FontSpec): number;
}

export function fontKey(f: FontSpec): string {
  return `${f.italic ? "italic " : ""}${f.weight} ${f.size}px "${f.family}"`;
}

/** Canvas-based measurer with a per-font cache. Browser only. */
export class CanvasMeasurer implements Measurer {
  private ctx: CanvasRenderingContext2D;
  private cache = new Map<string, number>();

  constructor() {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D is not available");
    this.ctx = ctx;
  }

  width(text: string, font: FontSpec): number {
    // Measure at a fixed 100px and scale: stable caching across sizes.
    const base: FontSpec = { ...font, size: 100 };
    const key = `${fontKey(base)}|${text}`;
    let w = this.cache.get(key);
    if (w === undefined) {
      const f = fontKey(base);
      this.ctx.font = f;
      w = this.ctx.measureText(text).width;
      // Only cache once the real face is available; fallback widths must not stick.
      if (document.fonts?.check(f, text)) {
        if (this.cache.size > 50_000) this.cache.clear();
        this.cache.set(key, w);
      }
    }
    return (w * font.size) / 100;
  }
}

/**
 * Deterministic approximate measurer for unit tests and server-side code.
 * Wider than typical fonts so that tests are conservative.
 */
export class ApproxMeasurer implements Measurer {
  width(text: string, font: FontSpec): number {
    let units = 0;
    for (const ch of text) {
      if (ch === " " || ch === " ") units += 0.28;
      else if (/[.,:;!'|il1]/.test(ch)) units += 0.3;
      else if (/[A-ZА-ЯЁШЩЖМЮ]/.test(ch)) units += 0.7;
      else if (/[mwшщжмюф%]/.test(ch)) units += 0.78;
      else if (/[0-9]/.test(ch)) units += 0.58;
      else units += 0.55;
    }
    const weightFactor = 1 + Math.max(0, font.weight - 400) / 2000;
    return units * font.size * weightFactor;
  }
}

let shared: Measurer | null = null;

/** Browser: canvas measurer; elsewhere: approximate measurer. */
export function getMeasurer(): Measurer {
  if (!shared) shared = typeof document !== "undefined" ? new CanvasMeasurer() : new ApproxMeasurer();
  return shared;
}

export function setMeasurer(m: Measurer) {
  shared = m;
}
