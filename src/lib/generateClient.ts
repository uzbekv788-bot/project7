import { buildSystemInstruction, buildUserPrompt } from "./prompt";
import { sanitizeCover } from "./coverSpec";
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
    cover: sanitizeCover(r.cover),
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
    'Answer with JSON only: {"title": string, "text": string, "hashtags": string[], "cover": {"headline": string, "emojis": string[], "palette": [string, string, string]}}',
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

export type ImageResult = { ok: true; image: string } | { ok: false; error: string };

/** Generates a photo for a post with Gemini via the site API. Not available inside a chat artifact. */
export async function generatePostImage(input: {
  platform: GenerateInput["platform"];
  title: string;
  text: string;
}): Promise<ImageResult> {
  if (isInClaudeViewer()) return { ok: false, error: "image_unavailable" };
  try {
    const res = await fetch("/api/image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = (await res.json().catch(() => ({}))) as { image?: string; error?: string };
    if (!res.ok || typeof data.image !== "string" || !data.image.startsWith("data:image/")) {
      return { ok: false, error: data.error === "image_quota" ? "image_quota" : "image_failed" };
    }
    return { ok: true, image: data.image };
  } catch {
    return { ok: false, error: "image_failed" };
  }
}

/** Downscales an image data URL to a small JPEG so it fits in localStorage history. */
export function compressImage(dataUrl: string, maxSide = 640, quality = 0.72): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      try {
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
