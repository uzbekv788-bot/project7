import { describe, expect, it } from "vitest";
import { buildSystemInstruction, buildUserPrompt } from "@/lib/prompt";
import type { GenerateInput } from "@/lib/types";

const base: GenerateInput = {
  platform: "instagram",
  mode: "topic",
  sourceText: "",
  image: true,
  topic: "Открытие кофейни",
  audience: "студенты",
  keywords: "кофе",
  tone: "selling",
  length: "long",
  emoji: false,
  hashtags: true,
  cta: true,
  lang: "ru",
};

describe("prompt", () => {
  it("uses the requested language and platform limit", () => {
    const s = buildSystemInstruction(base);
    expect(s).toContain("Russian");
    expect(s).toContain("2200");
    expect(buildSystemInstruction({ ...base, lang: "en" })).toContain("English");
  });
  it("includes topic, audience, keywords and options", () => {
    const u = buildUserPrompt(base);
    expect(u).toContain("Открытие кофейни");
    expect(u).toContain("студенты");
    expect(u).toContain("кофе");
    expect(u).toContain("220-350 words");
    expect(u).toContain("Do not use any emoji");
    expect(u).toContain("call to action");
  });
  it("forces short output for X", () => {
    const u = buildUserPrompt({ ...base, platform: "x" });
    expect(u).toContain("under 240 characters");
    expect(buildSystemInstruction({ ...base, platform: "x" })).toContain("280");
  });
  it("omits optional fields when empty", () => {
    const u = buildUserPrompt({ ...base, audience: "", keywords: "", hashtags: false });
    expect(u).not.toContain("Target audience");
    expect(u).toContain("empty hashtags array");
  });
});
