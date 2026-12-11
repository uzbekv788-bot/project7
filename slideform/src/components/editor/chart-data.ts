import type { ChartData } from "@/core/model/types";

export function chartCells(c: ChartData): string[][] {
  return [
    ["", ...c.series.map((s) => s.name)],
    ...c.categories.map((cat, i) => [cat, ...c.series.map((s) => String(s.values[i] ?? 0))]),
  ];
}

/** Grid → chart data; the first column is categories, the rest are numeric series. */
export function chartFromCells(cells: string[][], prev: ChartData): ChartData | null {
  if (cells.length < 2) return null;
  const head = cells[0].slice(1);
  const body = cells.slice(1);
  const values = body.map((row) =>
    head.map((_, i) => {
      const raw = (row[i + 1] ?? "").replace(",", ".");
      const n = Number(raw);
      return raw.trim() === "" || !Number.isFinite(n) ? 0 : n;
    }),
  );
  const series = head.map((name, i) => ({ name: name || `Ряд ${i + 1}`, values: values.map((r) => r[i]) }));
  if (!series.length) return null;
  return { ...prev, categories: body.map((r) => r[0] ?? ""), series };
}
