import { describe, expect, it } from "vitest";
import { addToHistory, HISTORY_LIMIT, removeFromHistory } from "@/lib/history";
import type { HistoryItem } from "@/lib/types";

const item = (id: string): HistoryItem => ({
  id,
  createdAt: 0,
  input: {
    platform: "vk",
    mode: "topic",
    sourceText: "",
    image: false,
    topic: "t",
    audience: "",
    keywords: "",
    tone: "friendly",
    length: "short",
    emoji: true,
    hashtags: true,
    cta: true,
    lang: "ru",
  },
  output: { title: id, text: "x", hashtags: [] },
});

describe("history", () => {
  it("adds newest first and dedupes by id", () => {
    const l = addToHistory(addToHistory([item("a")], item("b")), item("a"));
    expect(l.map((i) => i.id)).toEqual(["a", "b"]);
  });
  it("caps at the limit", () => {
    let l: HistoryItem[] = [];
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) l = addToHistory(l, item(String(i)));
    expect(l).toHaveLength(HISTORY_LIMIT);
    expect(l[0].id).toBe(String(HISTORY_LIMIT + 4));
  });
  it("removes by id", () => {
    expect(removeFromHistory([item("a"), item("b")], "a").map((i) => i.id)).toEqual(["b"]);
  });
});
