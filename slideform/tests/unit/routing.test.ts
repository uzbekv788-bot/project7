import { describe, expect, it } from "vitest";
import { routeTask } from "@/core/ai/router";
import { fallbackMessage } from "@/core/ai/labels";

const none = new Set<string>();

describe("routeTask", () => {
  it("uses the first candidate when it is healthy", () => {
    const r = routeTask("generate", "auto", true, none);
    expect(r).toMatchObject({ ok: true, routed: { provider: "gemini", fallbackFrom: [] } });
  });

  it("falls back to the next provider and records the failed one", () => {
    const r = routeTask("generate", "auto", true, new Set(["gemini"]));
    expect(r).toMatchObject({ ok: true, routed: { provider: "groq", fallbackFrom: ["gemini"] } });
  });

  it("edit prefers Groq, so a Groq failure moves the call to Gemini", () => {
    const r = routeTask("edit", "auto", true, new Set(["groq"]));
    expect(r).toMatchObject({ ok: true, routed: { provider: "gemini", fallbackFrom: ["groq"] } });
  });

  it("with fallback off, a failing manual choice is an error and nothing else is tried", () => {
    const r = routeTask("generate", "groq", false, new Set(["groq"]));
    expect(r).toMatchObject({ ok: false, status: 503, fallbackFrom: ["groq"] });
  });

  it("returns an error when every provider fails", () => {
    const r = routeTask("generate", "auto", true, new Set(["gemini", "groq"]));
    expect(r).toMatchObject({ ok: false, fallbackFrom: ["gemini", "groq"] });
  });

  it("builds a toast only when a fallback happened", () => {
    expect(fallbackMessage({ provider: "groq", fallbackFrom: [] })).toBeNull();
    expect(fallbackMessage({ provider: "groq", fallbackFrom: ["gemini"] })?.title).toBe(
      "Gemini недоступен, ответил Groq",
    );
  });
});
