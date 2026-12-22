"use client";
import { audio } from "./audio";
import { dbGet, dbPut } from "./db";
import { getSettings, updateSettings } from "./storage";

const MAX_FILES = 12;
const MAX_BYTES = 80 * 1024 * 1024;

export const loadTracks = async () => (await dbGet<File[]>("music", "tracks")) ?? [];

function playable(file: File) {
  return new Promise<boolean>((done) => {
    const el = new Audio(), url = URL.createObjectURL(file);
    const end = (ok: boolean) => { clearTimeout(timer); URL.revokeObjectURL(url); done(ok); };
    const timer = setTimeout(() => end(false), 10_000);
    el.onloadedmetadata = () => end(true);
    el.onerror = () => end(false);
    el.preload = "metadata";
    el.src = url;
  });
}

/** Replaces the saved tracks. Returns what was kept and whether it will survive a reload. */
export async function saveTracks(files: File[]): Promise<{ tracks: File[]; skipped: number; saved: boolean }> {
  const ok = await Promise.all(files.map(async (f, i) => i < MAX_FILES && f.size <= MAX_BYTES && (await playable(f))));
  const tracks = files.filter((_, i) => ok[i]);
  if (files.length && !tracks.length) return { tracks: await loadTracks(), skipped: files.length, saved: true };
  const saved = await dbPut("music", "tracks", tracks);
  audio.setTracks(tracks);
  if (tracks.length) updateSettings({ music: true, muted: false });
  return { tracks, skipped: files.length - tracks.length, saved };
}

let begun = false;
/** Starts music with the site, unless the visitor turned it off last time. */
export async function openWithMusic() {
  if (begun) return;
  begun = true;
  audio.setTracks(await loadTracks());
  const s = getSettings();
  if (s.autoMusic && !s.muted && !s.music) audio.autostart(() => updateSettings({ music: true }));
}
