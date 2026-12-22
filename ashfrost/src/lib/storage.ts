"use client";
import { useSyncExternalStore } from "react";
import type { Lang, Provider, QuizSession } from "./types";
import { audio } from "./audio";
import { DICT } from "./i18n";

export interface Settings {
  lang: Lang;
  provider: Provider | "auto"; music: boolean; autoMusic: boolean; musicVolume: number; sfxVolume: number; muted: boolean; graphics: "auto" | "high" | "low";
}
const DEFAULTS: Settings = { lang: "en", provider: "auto", music: false, autoMusic: true, musicVolume: 0.5, sfxVolume: 0.7, muted: false, graphics: "auto" };

const read = <T,>(area: "local" | "session", key: string): T | null => {
  try { return JSON.parse((area === "local" ? localStorage : sessionStorage).getItem(key) ?? "null") as T | null; }
  catch { return null; }
};
const write = (area: "local" | "session", key: string, value: unknown) => {
  try { (area === "local" ? localStorage : sessionStorage).setItem(key, JSON.stringify(value)); }
  catch { /* private mode or full: carry on without saving */ }
};

let settings: Settings | null = null;
const listeners = new Set<() => void>();
const levels = (s: Settings) => audio.setLevels({ music: s.musicVolume, sfx: s.sfxVolume, muted: s.muted });

export function getSettings(): Settings {
  if (!settings) {
    // "music" means playing now; openWithMusic turns it on once the browser allows sound.
    const lang: Lang = navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en";
    settings = { ...DEFAULTS, lang, ...read<Partial<Settings>>("local", "ashfrost.settings"), music: false };
    levels(settings);
  }
  return settings;
}
export function updateSettings(patch: Partial<Settings>) {
  settings = { ...getSettings(), ...patch };
  if (patch.music !== undefined) settings.autoMusic = patch.music;
  write("local", "ashfrost.settings", settings);
  levels(settings);
  if (patch.music === true) audio.startMusic();
  if (patch.music === false) audio.stopMusic();
  listeners.forEach((l) => l());
}
export const useSettings = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, getSettings, () => DEFAULTS);

export function useText() {
  const { lang } = useSettings();
  return { lang, t: DICT[lang] };
}

export const getSeen = () => read<string[]>("local", "ashfrost.seen") ?? [];
export const addSeen = (questions: string[]) =>
  write("local", "ashfrost.seen", [...getSeen().filter((q) => !questions.includes(q)), ...questions].slice(-200));

export const loadSession = () => read<QuizSession>("session", "ashfrost.session");
export const saveSession = (s: QuizSession) => write("session", "ashfrost.session", s);

export const useIsClient = () => useSyncExternalStore(() => () => {}, () => true, () => false);
