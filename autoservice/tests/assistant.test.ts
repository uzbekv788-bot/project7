import { describe, expect, it } from "vitest";
import {
  buildSystemPrompt,
  isSmallTalk,
  parseAgentReply,
  shouldStore,
} from "@/lib/assistant/prompt";
import { normalizeQuestion } from "@/lib/assistant/normalize";
import { defaultServices, defaultSettings } from "@/lib/content/defaults";

describe("normalizeQuestion", () => {
  it("lowercases, replaces ё and strips punctuation", () => {
    expect(normalizeQuestion("  Где ВЫ находитесь?!  Ещё вопрос… ")).toBe(
      "где вы находитесь еще вопрос",
    );
    expect(normalizeQuestion("ГРМ на Gentra-2019, сколько?")).toBe("грм на gentra-2019 сколько");
  });
});

describe("parseAgentReply", () => {
  it("reads JSON answers", () => {
    const r = parseAgentReply(
      '{"answer":"Замена масла от 120 000 сум.","reusable":true,"question":"Цена замены масла"}',
    );
    expect(r).toEqual({
      answer: "Замена масла от 120 000 сум.",
      reusable: true,
      question: "Цена замены масла",
    });
  });
  it("tolerates code fences and drops exclamation marks", () => {
    const r = parseAgentReply('```json\n{"answer":"Ждём вас!","reusable":false}\n```');
    expect(r.answer).toBe("Ждём вас.");
    expect(r.reusable).toBe(false);
    expect(r.question).toBeNull();
  });
  it("falls back to plain text", () => {
    const r = parseAgentReply("Работаем до 20:00");
    expect(r).toEqual({ answer: "Работаем до 20:00", reusable: true, question: null });
  });
});

describe("storage rules", () => {
  it("skips small talk", () => {
    expect(isSmallTalk("Спасибо!")).toBe(true);
    expect(isSmallTalk("Rahmat")).toBe(true);
    expect(isSmallTalk("Спасибо, а сколько стоит ГРМ?")).toBe(false);
    expect(shouldStore("Привет", true)).toBe(false);
  });
  it("stores real questions even when the model says not to", () => {
    expect(shouldStore("Сколько стоит замена ГРМ на Gentra", false)).toBe(true);
    expect(shouldStore("а это", false)).toBe(false);
    expect(shouldStore("ГРМ?", true)).toBe(true);
  });
});

describe("buildSystemPrompt", () => {
  const prompt = buildSystemPrompt(defaultSettings, defaultServices, [
    { question: "Какие часы работы?", answer: "С 9 до 20" },
  ]);
  it("contains prices in sums and contacts", () => {
    expect(prompt).toContain("Замена масла и фильтра: от 120 000 сум");
    expect(prompt).toContain("+998 71 200-45-45");
    expect(prompt).toContain("В: Какие часы работы?");
  });
  it("asks for JSON", () => {
    expect(prompt).toContain('"reusable"');
  });
});
