import type { MediaItem } from "@/data/types";

/** Small variant of a bundled image. */
export function smallSrc(src: string): string {
  return src.replace(/\.webp$/, "-sm.webp");
}

/**
 * Responsive sources for a large image: the 960 px and 1920 px variants and the
 * full file (native resolution, up to 4K), so each screen downloads only what
 * it can show. Undefined when the file is inlined (one-file build).
 */
export function srcSetOf(m: Pick<MediaItem, "src" | "width" | "portrait" | "md">): string | undefined {
  if (!m.src.endsWith(".webp")) return undefined;
  const sm = Math.min(m.width, m.portrait ? 720 : 960);
  const parts: string[] = [];
  if (sm < m.width) parts.push(`${smallSrc(m.src)} ${sm}w`);
  if (m.md && m.width > 1920) parts.push(`${m.src.replace(/\.webp$/, "-md.webp")} 1920w`);
  parts.push(`${m.src} ${m.width}w`);
  return parts.length > 1 ? parts.join(", ") : undefined;
}
