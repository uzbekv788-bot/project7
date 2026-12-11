import { describe, expect, it } from "vitest";
import { docToParagraphs, paragraphsToDoc } from "@/components/editor/tiptap-doc";
import { chartCells, chartFromCells } from "@/components/editor/chart-data";
import { diagramFrom } from "@/store/commands";
import type { Paragraph } from "@/core/model/types";

describe("Tiptap document ↔ model paragraphs", () => {
  it("round-trips bold, italic and lists", () => {
    const ps: Paragraph[] = [
      { runs: [{ text: "Обычный " }, { text: "жирный", bold: true }] },
      { runs: [{ text: "Пункт", italic: true }], list: "bullet" },
      { runs: [{ text: "Вложенный" }], list: "bullet", level: 1 },
      { runs: [{ text: "Номер" }], list: "number" },
    ];
    expect(docToParagraphs(paragraphsToDoc(ps))).toEqual(ps);
  });

  it("keeps an empty paragraph as one paragraph", () => {
    expect(docToParagraphs(paragraphsToDoc([]))).toEqual([{ runs: [] }]);
  });

  it("keeps token colours", () => {
    const ps: Paragraph[] = [{ runs: [{ text: "Акцент", color: "accent" }] }];
    expect(docToParagraphs(paragraphsToDoc(ps))).toEqual(ps);
  });
});

describe("chart grid ↔ chart data", () => {
  const chart = {
    type: "column" as const,
    categories: ["Q1", "Q2"],
    series: [
      { name: "План", values: [10, 12] },
      { name: "Факт", values: [9, 14] },
    ],
  };

  it("round-trips categories and series", () => {
    expect(chartFromCells(chartCells(chart), chart)).toEqual(chart);
  });

  it("reads decimal commas and treats blanks as zero", () => {
    const cells = [
      ["", "A"],
      ["Q1", "1,5"],
      ["Q2", ""],
    ];
    expect(chartFromCells(cells, chart)?.series[0].values).toEqual([1.5, 0]);
  });

  it("needs at least one data row", () => {
    expect(chartFromCells([["", "A"]], chart)).toBeNull();
  });
});

describe("diagram variants", () => {
  const labels = ["A", "B", "C"];
  it("flow chains nodes", () => {
    expect(diagramFrom("flow", labels).edges).toEqual([
      { from: "n1", to: "n2" },
      { from: "n2", to: "n3" },
    ]);
  });
  it("cycle closes the loop", () => {
    expect(diagramFrom("cycle", labels).edges).toContainEqual({ from: "n3", to: "n1" });
  });
  it("tree links each node to its parent", () => {
    expect(diagramFrom("tree", ["R", "L", "R2", "LL"]).edges).toEqual([
      { from: "n1", to: "n2" },
      { from: "n1", to: "n3" },
      { from: "n2", to: "n4" },
    ]);
  });
});
