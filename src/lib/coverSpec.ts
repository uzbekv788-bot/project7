import type { CoverSpec } from "./types";

const HEX = /^#[0-9a-fA-F]{6}$/;
export const DEFAULT_PALETTE = ["#8b5cf6", "#ec4899", "#fde68a"];

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

/** Validates an AI-designed cover; returns undefined when it is unusable. Dependency-free (runs in the browser). */
export function sanitizeCover(raw: unknown): CoverSpec | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const palette = strings(r.palette)
    .map((x) => x.trim())
    .filter((x) => HEX.test(x));
  return {
    headline: (typeof r.headline === "string" ? r.headline : "").trim().slice(0, 60),
    emojis: strings(r.emojis)
      .map((e) => e.trim())
      .filter((e) => e.length > 0 && e.length <= 8)
      .slice(0, 3),
    palette: palette.length >= 3 ? palette.slice(0, 3) : DEFAULT_PALETTE,
  };
}
