import { CHARACTERS } from "./data/characters";
import { REALMS } from "./data/realms";
import { dbPut } from "./db";
import { saveTracks } from "./music";

/** Fired after an import so open pages show the new files. */
export const FILES_CHANGED = "ashfrost:files";
export const MAX_IMAGES = 12;
const MAX_BYTES = 40 * 1024 * 1024;

export const readableImage = (f: File) =>
  f.size > MAX_BYTES ? Promise.resolve(false) : createImageBitmap(f).then((b) => { b.close(); return true; }, () => false);

/** Sorts files by name: "thor-1.jpg" belongs to Thor, and audio belongs to the player. */
export function sortFiles<T extends { name: string }>(files: T[]) {
  const ids = new Set(["home", ...[...CHARACTERS, ...REALMS].map((x) => x.id)]);
  const images = new Map<string, T[]>(), music: T[] = [], unknown: T[] = [];
  for (const f of [...files].sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }))) {
    const id = /^([a-z]+)[^a-z].*\.(jpe?g|png|webp|avif)$/i.exec(f.name)?.[1].toLowerCase();
    if (/\.(mp3|m4a|mp4|ogg|wav)$/i.test(f.name)) music.push(f);
    else if (id && ids.has(id)) images.set(id, [...(images.get(id) ?? []), f]);
    else unknown.push(f);
  }
  return { images, music, unknown };
}

/** Puts every file in its place in this browser. Pages named in the files are replaced, others stay. */
export async function importFiles(files: File[]) {
  const { images, music, unknown } = sortFiles(files);
  let pictures = 0, skipped = unknown.length, saved = true;
  for (const [id, list] of images) {
    const good: File[] = [];
    for (const f of list) if (good.length < MAX_IMAGES && (await readableImage(f))) good.push(f);
    skipped += list.length - good.length;
    pictures += good.length;
    if (good.length) saved = (await dbPut("images", id, good)) && saved;
  }
  let tracks = 0;
  if (music.length) {
    const r = await saveTracks(music);
    skipped += r.skipped;
    tracks = music.length - r.skipped;
    saved &&= r.saved;
  }
  window.dispatchEvent(new Event(FILES_CHANGED));
  return { pictures, tracks, skipped, saved };
}
