import { buildSystemInstruction, buildUserPrompt } from "./prompt";
import type { GenerateInput, GenerateOutput } from "./types";

export type GenerateResult = { ok: true; output: GenerateOutput } | { ok: false; error: string };

type SampleFn = {
  json: (
    input: string,
    opts?: { modelTier?: "quick" | "default" | "complex"; cache?: boolean },
  ) => Promise<unknown>;
};
type ClaudeRuntime = { use: (name: string) => Promise<unknown> };

function claudeRuntime(): ClaudeRuntime | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { claude?: ClaudeRuntime }).claude;
}

/** True when the page runs inside a Claude chat artifact viewer. */
export function isInClaudeViewer(): boolean {
  return Boolean(claudeRuntime()?.use);
}

function normalize(raw: unknown): GenerateOutput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.text !== "string" || !r.text.trim()) return null;
  const tags = Array.isArray(r.hashtags) ? r.hashtags.filter((h): h is string => typeof h === "string") : [];
  return {
    title: typeof r.title === "string" ? r.title : "",
    text: r.text.trim(),
    hashtags: tags.map((h) => (h.startsWith("#") ? h : `#${h}`).replace(/\s+/g, "")),
  };
}

async function generateViaClaude(runtime: ClaudeRuntime, input: GenerateInput): Promise<GenerateResult> {
  const sample = (await runtime.use("sample")) as SampleFn | null;
  if (!sample) return { ok: false, error: "unavailable" };
  const prompt = [
    buildSystemInstruction(input),
    "",
    buildUserPrompt(input),
    "",
    'Answer with JSON only: {"title": string, "text": string, "hashtags": string[]}',
  ].join("\n");
  try {
    const out = normalize(await sample.json(prompt, { modelTier: "quick", cache: false }));
    return out ? { ok: true, output: out } : { ok: false, error: "generic" };
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "rate_limited") return { ok: false, error: "rate_limited" };
    if (code === "not_granted") return { ok: false, error: "not_granted" };
    return { ok: false, error: "generic" };
  }
}

async function generateViaApi(input: GenerateInput): Promise<GenerateResult> {
  try {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const out = normalize(data);
    if (!res.ok || !out) {
      const err =
        typeof data.error === "string" && data.error !== "generation_failed" ? data.error : "generic";
      return { ok: false, error: err };
    }
    return { ok: true, output: out };
  } catch {
    return { ok: false, error: "generic" };
  }
}

export function generate(input: GenerateInput): Promise<GenerateResult> {
  const runtime = claudeRuntime();
  return runtime?.use ? generateViaClaude(runtime, input) : generateViaApi(input);
}
