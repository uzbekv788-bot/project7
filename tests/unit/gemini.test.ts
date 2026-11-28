import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_MODEL, generatePost, MissingKeyError, mockGenerate } from "@/lib/gemini";
import type { GenerateInput } from "@/lib/types";

const input: GenerateInput = {
  platform: "telegram",
  mode: "topic",
  sourceText: "",
  image: false,
  topic: "Новый курс",
  audience: "",
  keywords: "",
  tone: "expert",
  length: "medium",
  emoji: false,
  hashtags: false,
  cta: false,
  lang: "en",
};

describe("gemini", () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  it("targets Gemini 3.1 Flash Lite by default", () => {
    expect(DEFAULT_MODEL).toBe("gemini-3.1-flash-lite");
  });
  it("mock respects options", () => {
    const r = mockGenerate(input);
    expect(r.hashtags).toEqual([]);
    expect(r.text).not.toContain("✨");
    expect(r.text).toContain("Новый курс");
  });
  it("throws MissingKeyError without a key", async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MOCK;
    await expect(generatePost(input)).rejects.toBeInstanceOf(MissingKeyError);
  });
});

describe("withRetry", () => {
  it("retries transient 503 errors and then succeeds", async () => {
    const { withRetry } = await import("@/lib/gemini");
    let calls = 0;
    const r = await withRetry(
      async () => {
        calls++;
        if (calls < 3) throw Object.assign(new Error("high demand"), { status: 503 });
        return "ok";
      },
      3,
      1,
    );
    expect(r).toBe("ok");
    expect(calls).toBe(3);
  });
  it("gives up with BusyError", async () => {
    const { withRetry, BusyError } = await import("@/lib/gemini");
    await expect(
      withRetry(async () => Promise.reject(Object.assign(new Error("x"), { status: 503 })), 2, 1),
    ).rejects.toBeInstanceOf(BusyError);
  });
  it("does not retry other errors", async () => {
    const { withRetry } = await import("@/lib/gemini");
    let calls = 0;
    await expect(
      withRetry(async () => {
        calls++;
        throw Object.assign(new Error("bad"), { status: 400 });
      }),
    ).rejects.toThrow("bad");
    expect(calls).toBe(1);
  });
});

describe("cover spec", () => {
  it("sanitizes palette and emojis", async () => {
    const { coverSchema, DEFAULT_PALETTE } = await import("@/lib/schema");
    const c = coverSchema.parse({
      headline: " Hi ",
      emojis: ["☕", "", "🌴", "🔥", "🎮"],
      palette: ["red", "#fff"],
    });
    expect(c.headline).toBe("Hi");
    expect(c.emojis).toEqual(["☕", "🌴", "🔥"]);
    expect(c.palette).toEqual(DEFAULT_PALETTE);
  });
});
