import type { ChartData } from "../model/types";
import type { Measurer } from "../text/measure";

export type ChartDatum = {
  series: string;
  category: string;
  value: number;
  formatted: string;
  color: string;
};

export type Prim =
  | { t: "rect"; x: number; y: number; w: number; h: number; fill: string; r?: number; datum?: ChartDatum }
  | {
      t: "line";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke: string;
      width: number;
      dash?: number[];
    }
  | {
      t: "path";
      d: string;
      fill?: string;
      fillOpacity?: number;
      stroke?: string;
      width?: number;
      datum?: ChartDatum;
    }
  | {
      t: "circle";
      cx: number;
      cy: number;
      r: number;
      fill: string;
      stroke?: string;
      width?: number;
      datum?: ChartDatum;
    }
  | {
      t: "text";
      x: number;
      y: number;
      text: string;
      size: number;
      weight: number;
      fill: string;
      anchor: "start" | "middle" | "end";
      family: string;
    };

export type ChartTheme = {
  colors: string[];
  text: string;
  muted: string;
  grid: string;
  bg: string;
  family: string;
  numberFamily: string;
  size: number;
  locale: string;
};

export function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) {
    max = min === 0 ? 1 : min * 1.2;
    if (min > 0) min = 0;
  }
  const span = niceNum(max - min, false);
  const step = niceNum(span / Math.max(1, count - 1), true);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v / step) * step);
  return ticks;
}

function niceNum(range: number, round: boolean): number {
  const exp = Math.floor(Math.log10(range || 1));
  const f = range / 10 ** exp;
  let nf: number;
  if (round) nf = f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10;
  else nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nf * 10 ** exp;
}

export function formatNumber(v: number, locale: string, unit?: string): string {
  const abs = Math.abs(v);
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  const s = new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(v);
  if (!unit) return s;
  return unit === "%" ? `${s}%` : /^[$€£]$/.test(unit) ? `${unit}${s}` : `${s} ${unit}`;
}

function fitLabel(
  m: Measurer,
  text: string,
  maxW: number,
  theme: ChartTheme,
  size: number,
): { lines: string[]; size: number } {
  for (let s = size; s >= size * 0.72; s -= size * 0.07) {
    const font = { family: theme.family, weight: 400, italic: false, size: s };
    if (m.width(text, font) <= maxW) return { lines: [text], size: s };
    const words = text.split(/\s+/);
    if (words.length > 1) {
      // Best two-line split.
      let best: string[] | null = null;
      let bestW = Infinity;
      for (let i = 1; i < words.length; i++) {
        const a = words.slice(0, i).join(" ");
        const b = words.slice(i).join(" ");
        const w = Math.max(m.width(a, font), m.width(b, font));
        if (w < bestW) {
          bestW = w;
          best = [a, b];
        }
      }
      if (best && bestW <= maxW) return { lines: best, size: s };
    }
  }
  return { lines: [text], size: size * 0.72 };
}

/** Computes vector primitives for a chart in a box (slide units). Shared by SVG and PDF renderers. */
export function chartGeometry(
  chart: ChartData,
  box: { w: number; h: number },
  theme: ChartTheme,
  m: Measurer,
): Prim[] {
  const prims: Prim[] = [];
  const size = theme.size;
  const fmt = (v: number) => formatNumber(v, theme.locale, chart.unit);
  const color = (i: number) => theme.colors[i % theme.colors.length];
  const series = chart.series.filter((s) => s.values.length);
  const cats = chart.categories;

  if (chart.type === "pie" || chart.type === "donut") {
    const values = cats.map((_, i) => Math.max(0, series[0]?.values[i] ?? 0));
    const total = values.reduce((a, b) => a + b, 0) || 1;
    const legendW = Math.min(box.w * 0.45, 560);
    const r = Math.min((box.w - legendW - size * 2) / 2, box.h / 2 - size * 0.5);
    const cx = r + size * 0.5;
    const cy = box.h / 2;
    const inner = chart.type === "donut" ? r * 0.58 : 0;
    let a0 = -Math.PI / 2;
    values.forEach((v, i) => {
      const a1 = a0 + (v / total) * Math.PI * 2;
      prims.push({
        t: "path",
        d: arcPath(cx, cy, r, inner, a0, a1),
        fill: color(i),
        stroke: theme.bg,
        width: 3,
        datum: {
          series: series[0]?.name ?? "",
          category: cats[i],
          value: v,
          formatted: fmt(v),
          color: color(i),
        },
      });
      a0 = a1;
    });
    // Legend
    const lx = cx + r + size * 2;
    const rowH = size * 1.9;
    const startY = cy - (values.length * rowH) / 2 + rowH / 2;
    values.forEach((v, i) => {
      const y = startY + i * rowH;
      prims.push({
        t: "rect",
        x: lx,
        y: y - size * 0.35,
        w: size * 0.7,
        h: size * 0.7,
        fill: color(i),
        r: 2,
      });
      const pct = `${Math.round((v / total) * 100)}%`;
      const label = fitLabel(m, cats[i], box.w - lx - size * 4.5, theme, size);
      prims.push({
        t: "text",
        x: lx + size * 1.2,
        y,
        text: label.lines.join(" "),
        size: label.size,
        weight: 400,
        fill: theme.text,
        anchor: "start",
        family: theme.family,
      });
      prims.push({
        t: "text",
        x: box.w,
        y,
        text: pct,
        size,
        weight: 600,
        fill: theme.text,
        anchor: "end",
        family: theme.numberFamily,
      });
    });
    return prims;
  }

  // Legend for multi-series charts
  let top = 0;
  if (series.length > 1) {
    let x = 0;
    const y = size * 0.6;
    series.forEach((s, i) => {
      prims.push({ t: "rect", x, y: y - size * 0.32, w: size * 0.64, h: size * 0.64, fill: color(i), r: 2 });
      prims.push({
        t: "text",
        x: x + size * 0.95,
        y,
        text: s.name,
        size: size * 0.92,
        weight: 400,
        fill: theme.muted,
        anchor: "start",
        family: theme.family,
      });
      x +=
        size * 2 + m.width(s.name, { family: theme.family, weight: 400, italic: false, size: size * 0.92 });
    });
    top = size * 2;
  }

  const all = series.flatMap((s) => s.values);
  const ticks = niceTicks(Math.min(0, ...all), Math.max(0, ...all), 5);
  const vmin = ticks[0];
  const vmax = ticks[ticks.length - 1];
  const numFont = { family: theme.numberFamily, weight: 400, italic: false, size: size * 0.9 };

  if (chart.type === "bar") {
    const labelW = Math.min(
      box.w * 0.3,
      Math.max(...cats.map((c) => m.width(c, { ...numFont, family: theme.family }))) + size,
    );
    const plot = { x: labelW, y: top, w: box.w - labelW - size * 3.2, h: box.h - top - size * 1.6 };
    const sx = (v: number) => plot.x + ((v - vmin) / (vmax - vmin)) * plot.w;
    ticks.forEach((t) => {
      prims.push({
        t: "line",
        x1: sx(t),
        y1: plot.y,
        x2: sx(t),
        y2: plot.y + plot.h,
        stroke: theme.grid,
        width: t === 0 ? 2 : 1,
      });
      prims.push({
        t: "text",
        x: sx(t),
        y: plot.y + plot.h + size * 1.05,
        text: fmt(t),
        size: size * 0.82,
        weight: 400,
        fill: theme.muted,
        anchor: "middle",
        family: theme.numberFamily,
      });
    });
    const band = plot.h / cats.length;
    const barH = Math.min((band * 0.7) / series.length, size * 2.4);
    cats.forEach((c, ci) => {
      const groupH = barH * series.length;
      const y0 = plot.y + ci * band + (band - groupH) / 2;
      const label = fitLabel(m, c, labelW - size * 0.8, theme, size);
      label.lines.forEach((ln, li) =>
        prims.push({
          t: "text",
          x: labelW - size * 0.8,
          y: y0 + groupH / 2 + (li - (label.lines.length - 1) / 2) * label.size * 1.15,
          text: ln,
          size: label.size,
          weight: 400,
          fill: theme.text,
          anchor: "end",
          family: theme.family,
        }),
      );
      series.forEach((s, si) => {
        const v = s.values[ci] ?? 0;
        const x0 = sx(Math.max(vmin, Math.min(0, v)));
        const x1 = sx(Math.max(0, v));
        const datum = { series: s.name, category: c, value: v, formatted: fmt(v), color: color(si) };
        prims.push({
          t: "rect",
          x: x0,
          y: y0 + si * barH,
          w: Math.max(1, x1 - x0),
          h: barH * 0.9,
          fill: color(si),
          r: 2,
          datum,
        });
        if (chart.showValues !== false && series.length === 1)
          prims.push({
            t: "text",
            x: x1 + size * 0.4,
            y: y0 + si * barH + barH * 0.45,
            text: fmt(v),
            size: size * 0.85,
            weight: 600,
            fill: theme.text,
            anchor: "start",
            family: theme.numberFamily,
          });
      });
    });
    return prims;
  }

  // Column / line / area share a vertical value axis.
  const axisW = Math.max(...ticks.map((t) => m.width(fmt(t), numFont))) + size * 0.8;
  const catLabelSize = size;
  const plot = {
    x: axisW,
    y: top + size * 0.6,
    w: box.w - axisW,
    h: box.h - top - size * 0.6 - catLabelSize * 2.8,
  };
  const sy = (v: number) => plot.y + plot.h - ((v - vmin) / (vmax - vmin)) * plot.h;
  ticks.forEach((t) => {
    prims.push({
      t: "line",
      x1: plot.x,
      y1: sy(t),
      x2: plot.x + plot.w,
      y2: sy(t),
      stroke: theme.grid,
      width: t === 0 ? 2 : 1,
    });
    prims.push({
      t: "text",
      x: plot.x - size * 0.6,
      y: sy(t),
      text: fmt(t),
      size: size * 0.82,
      weight: 400,
      fill: theme.muted,
      anchor: "end",
      family: theme.numberFamily,
    });
  });
  const band = plot.w / cats.length;
  cats.forEach((c, ci) => {
    const label = fitLabel(m, c, band * 0.94, theme, catLabelSize);
    label.lines.forEach((ln, li) =>
      prims.push({
        t: "text",
        x: plot.x + band * (ci + 0.5),
        y: plot.y + plot.h + catLabelSize * 1.1 + li * label.size * 1.15,
        text: ln,
        size: label.size,
        weight: 400,
        fill: theme.text,
        anchor: "middle",
        family: theme.family,
      }),
    );
  });

  if (chart.type === "column") {
    const barW = Math.min((band * 0.68) / series.length, size * 4);
    cats.forEach((c, ci) => {
      const groupW = barW * series.length;
      const x0 = plot.x + ci * band + (band - groupW) / 2;
      series.forEach((s, si) => {
        const v = s.values[ci] ?? 0;
        const y0 = sy(Math.max(0, v));
        const y1 = sy(Math.min(0, v));
        const datum = { series: s.name, category: c, value: v, formatted: fmt(v), color: color(si) };
        prims.push({
          t: "rect",
          x: x0 + si * barW + barW * 0.05,
          y: y0,
          w: barW * 0.9,
          h: Math.max(1, y1 - y0),
          fill: color(si),
          r: 2,
          datum,
        });
        if (chart.showValues !== false && series.length * cats.length <= 12)
          prims.push({
            t: "text",
            x: x0 + si * barW + barW / 2,
            y: y0 - size * 0.7,
            text: fmt(v),
            size: size * 0.82,
            weight: 600,
            fill: theme.text,
            anchor: "middle",
            family: theme.numberFamily,
          });
      });
    });
    return prims;
  }

  // line / area
  series.forEach((s, si) => {
    const pts = cats.map((_, ci) => [plot.x + band * (ci + 0.5), sy(s.values[ci] ?? 0)] as const);
    const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
    if (chart.type === "area") {
      const base = sy(Math.max(vmin, 0));
      prims.push({
        t: "path",
        d: `${d} L${pts.at(-1)![0].toFixed(1)} ${base.toFixed(1)} L${pts[0][0].toFixed(1)} ${base.toFixed(1)} Z`,
        fill: color(si),
        fillOpacity: series.length > 1 ? 0.18 : 0.22,
      });
    }
    prims.push({ t: "path", d, stroke: color(si), width: size * 0.16 });
    pts.forEach(([x, y], ci) => {
      const v = s.values[ci] ?? 0;
      prims.push({
        t: "circle",
        cx: x,
        cy: y,
        r: size * 0.28,
        fill: theme.bg,
        stroke: color(si),
        width: size * 0.12,
        datum: { series: s.name, category: cats[ci], value: v, formatted: fmt(v), color: color(si) },
      });
    });
    if (chart.showValues !== false && series.length === 1 && cats.length <= 10)
      pts.forEach(([x, y], ci) =>
        prims.push({
          t: "text",
          x,
          y: y - size * 1.0,
          text: fmt(s.values[ci] ?? 0),
          size: size * 0.82,
          weight: 600,
          fill: theme.text,
          anchor: "middle",
          family: theme.numberFamily,
        }),
      );
  });
  return prims;
}

function arcPath(cx: number, cy: number, r: number, inner: number, a0: number, a1: number): string {
  const full = a1 - a0 >= Math.PI * 2 - 1e-6;
  if (full) a1 = a0 + Math.PI * 2 - 1e-4;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const p = (rad: number, a: number) =>
    `${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`;
  if (inner <= 0) return `M${cx} ${cy} L${p(r, a0)} A${r} ${r} 0 ${large} 1 ${p(r, a1)} Z`;
  return `M${p(r, a0)} A${r} ${r} 0 ${large} 1 ${p(r, a1)} L${p(inner, a1)} A${inner} ${inner} 0 ${large} 0 ${p(inner, a0)} Z`;
}
