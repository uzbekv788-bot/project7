import type { Style } from "../styles/types";

const loaded = new Set<string>();

/** Loads all faces a style may use; resolves when they are ready for measuring. */
export async function ensureStyleFonts(style: Style): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const families = new Set(Object.values(style.fonts));
  const jobs: Promise<unknown>[] = [];
  for (const family of families) {
    for (const spec of ["400", "500", "600", "700", "italic 400", "italic 600"]) {
      const key = `${spec} 40px "${family}"`;
      if (loaded.has(key)) continue;
      jobs.push(
        document.fonts
          .load(key, "AaЖж1")
          .then(() => loaded.add(key))
          .catch(() => undefined),
      );
    }
  }
  if (jobs.length) await Promise.all(jobs);
}

export function styleFontsLoaded(style: Style): boolean {
  return [...new Set(Object.values(style.fonts))].every((f) => loaded.has(`400 40px "${f}"`));
}
