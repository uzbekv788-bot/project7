import { describe, expect, it } from "vitest";
import { stripImages } from "@/lib/history";
import { mockImage } from "@/lib/image";
import { buildImagePrompt, buildUserPrompt, IMAGE_ASPECT } from "@/lib/prompt";
import { generateInputSchema, imageInputSchema } from "@/lib/schema";
import type { GenerateInput, HistoryItem } from "@/lib/types";
import { appendPhrase, SPEECH_LANG } from "@/lib/useSpeechInput";

const base = { platform: "vk", tone: "friendly", length: "short" } as const;

describe("text mode", () => {
  it("accepts own text without a topic", () => {
    const r = generateInputSchema.safeParse({ ...base, mode: "text", sourceText: "Мы открыли новую студию" });
    expect(r.success).toBe(true);
  });
  it("requires own text in text mode", () => {
    expect(generateInputSchema.safeParse({ ...base, mode: "text", topic: "Йога" }).success).toBe(false);
  });
  it("still requires a topic in topic mode", () => {
    expect(generateInputSchema.safeParse({ ...base, mode: "topic", sourceText: "что-то" }).success).toBe(
      false,
    );
  });
  it("prompt rewrites the draft instead of using a topic", () => {
    const input = generateInputSchema.parse({
      ...base,
      mode: "text",
      sourceText: "Черновик про йогу",
    }) as GenerateInput;
    const p = buildUserPrompt(input);
    expect(p).toContain("Черновик про йогу");
    expect(p).toContain("draft");
    expect(p).not.toContain("Topic:");
  });
});

describe("images", () => {
  it("uses platform aspect ratios", () => {
    expect(IMAGE_ASPECT.tiktok).toBe("9:16");
    expect(IMAGE_ASPECT.instagram).toBe("4:5");
  });
  it("builds an image prompt without text in the picture", () => {
    const p = buildImagePrompt("instagram", "Кофейня", "Открытие кофейни");
    expect(p).toContain("Instagram");
    expect(p).toContain("Открытие кофейни");
    expect(p).toMatch(/Do not render any text/);
  });
  it("mock image is a data URL", () => {
    expect(mockImage({ platform: "x", title: "", text: "abc" })).toMatch(/^data:image\/svg\+xml;base64,/);
  });
  it("validates image input", () => {
    expect(imageInputSchema.safeParse({ platform: "x", text: "ab" }).success).toBe(false);
    expect(imageInputSchema.safeParse({ platform: "x", text: "abc" }).success).toBe(true);
  });
  it("drops photos from older history items", () => {
    const item = (id: string): HistoryItem => ({
      id,
      createdAt: 0,
      input: {} as GenerateInput,
      output: { title: "", text: "t", hashtags: [] },
      image: "data:image/jpeg;base64,AAA",
    });
    const r = stripImages([item("a"), item("b"), item("c")], 1);
    expect(r.map((i) => Boolean(i.image))).toEqual([true, false, false]);
  });
});

describe("voice input", () => {
  it("recognizes Russian", () => {
    expect(SPEECH_LANG).toBe("ru-RU");
  });
  it("appends phrases with spacing and limit", () => {
    expect(appendPhrase("", "привет", 100)).toBe("привет");
    expect(appendPhrase("привет", "мир", 100)).toBe("привет мир");
    expect(appendPhrase("привет ", "мир", 100)).toBe("привет мир");
    expect(appendPhrase("абв", "где", 5)).toBe("абв г");
  });
});
