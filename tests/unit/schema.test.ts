import { describe, expect, it } from "vitest";
import { generateInputSchema, generateOutputSchema } from "@/lib/schema";

const valid = { platform: "instagram", topic: "Coffee shop", tone: "friendly", length: "short" };

describe("generateInputSchema", () => {
  it("accepts minimal valid input and applies defaults", () => {
    const r = generateInputSchema.parse(valid);
    expect(r).toMatchObject({ emoji: true, hashtags: true, cta: true, lang: "ru", audience: "" });
  });
  it("rejects short topic", () => {
    expect(generateInputSchema.safeParse({ ...valid, topic: "a" }).success).toBe(false);
  });
  it("rejects too long topic", () => {
    expect(generateInputSchema.safeParse({ ...valid, topic: "x".repeat(501) }).success).toBe(false);
  });
  it("rejects unknown platform", () => {
    expect(generateInputSchema.safeParse({ ...valid, platform: "myspace" }).success).toBe(false);
  });
});

describe("generateOutputSchema", () => {
  it("requires text", () => {
    expect(generateOutputSchema.safeParse({ title: "a", text: "", hashtags: [] }).success).toBe(false);
  });
});
