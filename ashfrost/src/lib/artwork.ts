import "server-only";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

/**
 * Optional images the site owner has the right to use.
 * Files in public/artwork named after an id (kratos.jpg, midgard.webp) appear on that page.
 * Read at build time, so a missing file never becomes a broken image.
 */
export function ownedArtwork(): Record<string, string> {
  const dir = path.join(process.cwd(), "public", "artwork");
  if (!existsSync(dir)) return {};
  return Object.fromEntries(
    readdirSync(dir).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f)).map((f) => [path.parse(f).name.toLowerCase(), `/artwork/${encodeURIComponent(f)}`]),
  );
}
