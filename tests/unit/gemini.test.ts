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
