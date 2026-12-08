import { describe, expect, it } from "vitest";
import {
  LEVELS,
  TUNING,
  createState,
  discountFor,
  maxScoreAt,
  secondsFor,
  steer,
  step,
  toNext,
  type State,
} from "@/lib/game/engine";

describe("game: discount levels", () => {
  it("maps points to 0 / 5 / 10 / 15 %", () => {
    expect(discountFor(0)).toBe(0);
    expect(discountFor(1799)).toBe(0);
    expect(discountFor(1800)).toBe(5);
    expect(discountFor(4399)).toBe(5);
    expect(discountFor(4400)).toBe(10);
    expect(discountFor(7500)).toBe(15);
    expect(discountFor(1e6)).toBe(15);
  });

  it("reports progress to the next discount", () => {
    expect(toNext(900)).toEqual({ discount: 5, left: 900, progress: 0.5 });
    expect(toNext(4400)?.discount).toBe(15);
    expect(toNext(8000)).toBeNull();
  });

  it("each discount costs more driving than the previous one", () => {
    const t = LEVELS.slice(1).map((l) => secondsFor(l.at));
    expect(t[0]).toBeGreaterThan(40); // 5 % ≈ 45 s of clean driving
    expect(t[1] - t[0]).toBeGreaterThan(30);
    expect(t[2]).toBeGreaterThan(100);
  });

  it("every level is harder: faster growth, denser rows", () => {
    for (let i = 1; i < TUNING.length; i++) {
      expect(TUNING[i].step).toBeGreaterThan(TUNING[i - 1].step);
      expect(TUNING[i].gap).toBeLessThan(TUNING[i - 1].gap);
      expect(TUNING[i].double).toBeGreaterThan(TUNING[i - 1].double);
    }
  });
});

describe("game: engine", () => {
  it("speeds up every 5 seconds", () => {
    const s = createState(1);
    const v0 = s.speed;
    for (let i = 0; i < 60 * 5 + 1; i++) step(s, 1 / 60, { obstacles: false });
    expect(s.speed).toBeCloseTo(v0 * TUNING[0].step, 5);
  });

  it("max score bound grows with time", () => {
    expect(maxScoreAt(10)).toBeLessThan(maxScoreAt(20));
    expect(maxScoreAt(secondsFor(1800) + 0.1)).toBeGreaterThanOrEqual(1800);
  });

  it("idle driving crashes sooner or later", () => {
    const s = createState(42);
    while (!s.over && s.t < 60) step(s, 1 / 60);
    expect(s.over).toBe(true);
  });

  // Fairness: a look-ahead driver with perfect reactions never meets a wall it cannot pass.
  it("every generated road can be driven through", () => {
    const clone = (s: State): State => ({
      ...s,
      queue: [...s.queue],
      obstacles: s.obstacles.map((o) => ({ ...o })),
    });
    let budget = 0;
    const search = (s: State, depth: number): number | null => {
      if (depth === 0) return 0;
      for (const a of [0, -1, 1] as const) {
        if ((a === -1 && s.lane === 0) || (a === 1 && s.lane === 2)) continue;
        if (--budget < 0) return null;
        const c = clone(s);
        if (a) steer(c, a);
        for (let i = 0; i < 6 && !c.over; i++) step(c, 1 / 60);
        if (!c.over && search(c, depth - 1) !== null) return a;
      }
      return null;
    };
    for (let seed = 1; seed <= 8; seed++) {
      const s = createState(seed * 7919);
      for (let k = 0; !s.over && s.t < 115; k++) {
        if (k % 6 === 0) {
          budget = 20000;
          const a = search(s, 15);
          if (a) steer(s, a as 1 | -1);
        }
        step(s, 1 / 60);
      }
      expect(s.over, `seed ${seed} crashed at ${s.t.toFixed(1)} s`).toBe(false);
      expect(discountFor(s.score)).toBe(15);
    }
  }, 30_000);
});
