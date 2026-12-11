import { describe, expect, it } from "vitest";
import { resizeBox, snapMove, snapResize } from "@/core/edit/snap";

const slide = { w: 1920, h: 1080 };

describe("snapping", () => {
  it("snaps a box centre to the slide centre line and draws the guide", () => {
    const r = snapMove({ x: 503, y: 200, w: 920, h: 200 }, [], slide);
    expect(r.box.x).toBe(500); // centre 963 → 960
    expect(r.guides.some((g) => g.axis === "x" && g.pos === 960)).toBe(true);
  });

  it("snaps to a neighbour's edge and reports the guide", () => {
    const other = { x: 100, y: 100, w: 400, h: 300 };
    const r = snapMove({ x: 503, y: 600, w: 300, h: 100 }, [other], slide);
    expect(r.box.x).toBe(500);
    const g = r.guides.find((x) => x.axis === "x" && x.pos === 500);
    expect(g).toBeTruthy();
  });

  it("does not snap beyond the threshold", () => {
    const r = snapMove({ x: 520, y: 600, w: 300, h: 100 }, [{ x: 100, y: 100, w: 400, h: 300 }], slide);
    expect(r.box.x).toBe(520);
    expect(r.guides).toEqual([]);
  });

  it("resize snaps only the moved edge", () => {
    const r = snapResize({ x: 100, y: 100, w: 402, h: 300 }, "e", [{ x: 0, y: 0, w: 500, h: 50 }], slide);
    expect(r.box.x).toBe(100);
    expect(r.box.w).toBe(400);
  });
});

describe("resizeBox", () => {
  const start = { x: 100, y: 100, w: 400, h: 200 };
  it("moves the far edge for a south-east handle", () => {
    expect(resizeBox(start, "se", 50, 20)).toEqual({ x: 100, y: 100, w: 450, h: 220 });
  });
  it("moves the near edge for a north-west handle", () => {
    expect(resizeBox(start, "nw", 40, 0)).toEqual({ x: 140, y: 100, w: 360, h: 200 });
  });
  it("keeps ratio with keepRatio on a corner", () => {
    const r = resizeBox(start, "se", 100, 0, { keepRatio: true });
    expect(r.w / r.h).toBeCloseTo(2);
  });
  it("scales around the centre with fromCenter", () => {
    const r = resizeBox(start, "e", 50, 0, { fromCenter: true });
    expect(r.x + r.w / 2).toBeCloseTo(300); // centre stays put
    expect(r.w).toBe(500); // both edges move by dx
  });
  it("never goes below the minimum size", () => {
    expect(resizeBox(start, "se", -1000, -1000).w).toBe(8);
  });
});
