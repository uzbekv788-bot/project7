import type { HistoryItem } from "./types";

export const HISTORY_KEY = "smm-spark:history";
export const HISTORY_LIMIT = 20;

export function addToHistory(list: HistoryItem[], item: HistoryItem): HistoryItem[] {
  return [item, ...list.filter((i) => i.id !== item.id)].slice(0, HISTORY_LIMIT);
}

export function removeFromHistory(list: HistoryItem[], id: string): HistoryItem[] {
  return list.filter((i) => i.id !== id);
}

export function loadHistory(): HistoryItem[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as HistoryItem[]).slice(0, HISTORY_LIMIT) : [];
  } catch {
    return [];
  }
}

/** Saves history; if storage is full, drops photos from older items (then all) and retries. */
export function saveHistory(list: HistoryItem[]): void {
  const attempts = [list, stripImages(list, 3), stripImages(list, 0)];
  for (const attempt of attempts) {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(attempt));
      return;
    } catch {
      /* quota exceeded or storage unavailable: try a lighter version */
    }
  }
}

export function stripImages(list: HistoryItem[], keep: number): HistoryItem[] {
  return list.map((item, i) => (i < keep ? item : { ...item, image: undefined }));
}
