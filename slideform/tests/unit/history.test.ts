import { describe, expect, it } from "vitest";
import { HISTORY_LIMIT, Transaction, emptyHistory, record, redo, undo } from "@/core/history/history";

type Doc = { n: number; items: string[] };

describe("history", () => {
  it("records, undoes and redoes", () => {
    let v: Doc = { n: 0, items: [] };
    let h = emptyHistory();
    ({ value: v, history: h } = record(v, h, "a", (d) => void (d.n = 1)));
    ({ value: v, history: h } = record(v, h, "b", (d) => void d.items.push("x")));
    expect(h.past).toHaveLength(2);
    ({ value: v, history: h } = undo(v, h));
    expect(v).toEqual({ n: 1, items: [] });
    ({ value: v, history: h } = undo(v, h));
    expect(v).toEqual({ n: 0, items: [] });
    ({ value: v, history: h } = redo(v, h));
    ({ value: v, history: h } = redo(v, h));
    expect(v).toEqual({ n: 1, items: ["x"] });
  });

  it("ignores no-op changes and clears redo on a new change", () => {
    let v: Doc = { n: 0, items: [] };
    let h = emptyHistory();
    const r = record(v, h, "noop", () => {});
    expect(r.changed).toBe(false);
    ({ value: v, history: h } = record(v, h, "a", (d) => void (d.n = 1)));
    ({ value: v, history: h } = undo(v, h));
    expect(h.future).toHaveLength(1);
    ({ value: v, history: h } = record(v, h, "b", (d) => void (d.n = 5)));
    expect(h.future).toHaveLength(0);
  });

  it("coalesces consecutive edits with the same key into one entry", () => {
    let v: Doc = { n: 0, items: [] };
    let h = emptyHistory();
    for (let i = 1; i <= 10; i++)
      ({ value: v, history: h } = record(v, h, "slider", (d) => void (d.n = i), {
        coalesce: "k",
        now: 1000 + i * 50,
      }));
    expect(h.past).toHaveLength(1);
    ({ value: v, history: h } = undo(v, h));
    expect(v.n).toBe(0);
    // A pause breaks the group
    ({ value: v, history: h } = record(v, h, "s", (d) => void (d.n = 1), { coalesce: "k", now: 10_000 }));
    ({ value: v, history: h } = record(v, h, "s", (d) => void (d.n = 2), { coalesce: "k", now: 20_000 }));
    expect(h.past).toHaveLength(2);
  });

  it("a transaction (bulk/AI operation) undoes in one step", () => {
    let v: Doc = { n: 0, items: ["a", "b"] };
    let h = emptyHistory();
    const t = new Transaction(v);
    t.apply((d) => void (d.n = 3));
    t.apply((d) => void d.items.push("c"));
    t.apply((d) => void d.items.splice(0, 1));
    v = t.value;
    h = t.commit(h, "AI: rewrite");
    expect(v).toEqual({ n: 3, items: ["b", "c"] });
    expect(h.past).toHaveLength(1);
    ({ value: v, history: h } = undo(v, h));
    expect(v).toEqual({ n: 0, items: ["a", "b"] });
    ({ value: v } = redo(v, h));
    expect(v).toEqual({ n: 3, items: ["b", "c"] });
  });

  it("caps the stack", () => {
    let v: Doc = { n: 0, items: [] };
    let h = emptyHistory();
    for (let i = 1; i <= HISTORY_LIMIT + 20; i++)
      ({ value: v, history: h } = record(v, h, "x", (d) => void (d.n = i)));
    expect(h.past).toHaveLength(HISTORY_LIMIT);
  });
});
