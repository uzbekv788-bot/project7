import { CHARACTERS } from "./data/characters";
import { REALMS } from "./data/realms";
import { dbPut } from "./db";
import { saveTracks } from "./music";
import { unzip } from "./unzip";

/** Fired after an import so open pages show the new files. */
export const FILES_CHANGED = "ashfrost:files";
export const MAX_IMAGES = 12;
const MAX_BYTES = 40 * 1024 * 1024;

/** Lets the browser open the file without decoding every pixel, which matters for a batch of 4K images. */
export function readableImage(f: File) {
  if (f.size > MAX_BYTES) return Promise.resolve(false);
  return new Promise<boolean>((done) => {
    const img = new Image(), url = URL.createObjectURL(f);
    const end = (ok: boolean) => { URL.revokeObjectURL(url); done(ok); };
    img.onload = () => end(img.naturalWidth > 0);
    img.onerror = () => end(false);
    img.src = url;
  });
}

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
export async function importFiles(chosen: File[]) {
  const files = (await Promise.all(chosen.map((f) => (/\.zip$/i.test(f.name) ? unzip(f) : [f])))).flat();
  const { images, music, unknown } = sortFiles(files);
  let pictures = 0, skipped = unknown.length, saved = true;
  for (const [id, list] of images) {
    const ok = await Promise.all(list.map(readableImage));
    const good = list.filter((_, i) => ok[i]).slice(0, MAX_IMAGES);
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
