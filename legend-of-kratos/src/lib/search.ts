/** Client-safe search helpers (no content data imported here). */

export type SearchKind = "page" | "character" | "event" | "realm" | "location" | "place" | "weapon" | "secret" | "game";

export interface SearchEntry {
  /** kind */
  k: SearchKind;
  /** title */
  t: string;
  /** subtitle */
  s: string;
  /** href */
  h: string;
  /** extra keywords (other-language name, official spelling) */
  w: string;
}

/** Lower-case, strip accents, unify ё/е — used by both the palette and the search page. */
export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ё/g, "е")
    .replace(/[ðđ]/g, "d")
    .replace(/þ/g, "th")
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o");
}

export function searchEntries(index: SearchEntry[], query: string, limit = 40): SearchEntry[] {
  const q = normalize(query.trim());
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const scored: { e: SearchEntry; score: number }[] = [];
  for (const e of index) {
    const title = normalize(e.t);
    const hay = `${title} ${normalize(e.w)} ${normalize(e.s)}`;
    if (!terms.every((t) => hay.includes(t))) continue;
    let score = 0;
    if (title === q) score += 100;
    if (title.startsWith(q)) score += 50;
    if (title.includes(q)) score += 25;
    if (normalize(e.w).includes(q)) score += 10;
    score += e.k === "character" ? 6 : e.k === "page" ? 5 : e.k === "realm" ? 4 : 0;
    score -= title.length / 40;
    scored.push({ e, score });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.e);
}

export const kindLabel: Record<SearchKind, { ru: string; en: string }> = {
  page: { ru: "Раздел", en: "Section" },
  character: { ru: "Персонаж", en: "Character" },
  event: { ru: "Событие", en: "Event" },
  realm: { ru: "Мир", en: "Realm" },
  location: { ru: "Место (Север)", en: "Location (North)" },
  place: { ru: "Место (Греция)", en: "Place (Greece)" },
  weapon: { ru: "Оружие и реликвии", en: "Weapons and relics" },
  secret: { ru: "Тайна", en: "Secret" },
  game: { ru: "Игра", en: "Game" },
};
