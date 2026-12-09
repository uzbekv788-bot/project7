import { uid } from "@/core/model/ids";
import type { Deck } from "@/core/model/types";
import { db, type SnapshotRecord } from "./db";

export const MAX_SNAPSHOTS = 20;

/** Brings stored decks to the current schema version. */
export function migrateDeck(raw: unknown): Deck {
  const d = raw as Partial<Deck> & Record<string, unknown>;
  return {
    id: String(d.id),
    title: typeof d.title === "string" && d.title.trim() ? d.title : "Без названия",
    createdAt: Number(d.createdAt ?? Date.now()),
    updatedAt: Number(d.updatedAt ?? d.createdAt ?? Date.now()),
    styleId: typeof d.styleId === "string" ? d.styleId : "editorial",
    language: typeof d.language === "string" ? d.language : "ru",
    slides: Array.isArray(d.slides) ? d.slides : [],
    source: d.source,
    version: 1,
  };
}

export async function listDecks(): Promise<Deck[]> {
  const all = await (await db()).getAll("decks");
  return all.map(migrateDeck).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getDeck(id: string): Promise<Deck | undefined> {
  const d = await (await db()).get("decks", id);
  return d ? migrateDeck(d) : undefined;
}

export async function putDeck(deck: Deck): Promise<void> {
  await (await db()).put("decks", deck);
}

export async function saveDeck(deck: Deck): Promise<Deck> {
  const next = { ...deck, updatedAt: Date.now() };
  await putDeck(next);
  return next;
}

export async function renameDeck(id: string, title: string): Promise<Deck | undefined> {
  const deck = await getDeck(id);
  if (!deck) return undefined;
  return saveDeck({ ...deck, title: title.trim() || deck.title });
}

/**
 * Title for a copy: "Отчёт" → "Отчёт (копия)", then "(копия 2)", "(копия 3)"…
 * Copying a copy continues the numbering instead of stacking suffixes.
 */
export function copyTitle(title: string, taken: Iterable<string>, suffix = "копия"): string {
  const esc = suffix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const base = title.replace(new RegExp(`\\s*\\(${esc}(?:\\s+\\d+)?\\)$`), "");
  const used = new Set(taken);
  for (let n = 1; ; n++) {
    const candidate = `${base} (${n === 1 ? suffix : `${suffix} ${n}`})`;
    if (!used.has(candidate)) return candidate;
  }
}

export async function duplicateDeck(id: string, suffix = "копия"): Promise<Deck | undefined> {
  const deck = await getDeck(id);
  if (!deck) return undefined;
  const titles = (await listDecks()).map((d) => d.title);
  const now = Date.now();
  const copy: Deck = {
    ...structuredClone(deck),
    id: uid("deck"),
    title: copyTitle(deck.title, titles, suffix),
    createdAt: now,
    updatedAt: now,
  };
  await putDeck(copy);
  return copy;
}

export type DeletedDeck = { deck: Deck; snapshots: SnapshotRecord[] };

/** Deletes a deck with its snapshots; returns what is needed to undo. */
export async function deleteDeck(id: string): Promise<DeletedDeck | undefined> {
  const database = await db();
  const deck = await database.get("decks", id);
  if (!deck) return undefined;
  const snapshots = await database.getAllFromIndex("snapshots", "deckId", id);
  const tx = database.transaction(["decks", "snapshots"], "readwrite");
  await tx.objectStore("decks").delete(id);
  for (const s of snapshots) await tx.objectStore("snapshots").delete(s.id);
  await tx.done;
  return { deck: migrateDeck(deck), snapshots };
}

export async function restoreDeleted(d: DeletedDeck): Promise<void> {
  const database = await db();
  const tx = database.transaction(["decks", "snapshots"], "readwrite");
  await tx.objectStore("decks").put(d.deck);
  for (const s of d.snapshots) await tx.objectStore("snapshots").put(s);
  await tx.done;
}

/* ── Version history ───────────────────────────────────────────── */

export async function createSnapshot(deck: Deck, label: string): Promise<SnapshotRecord> {
  const database = await db();
  const snap: SnapshotRecord = {
    id: uid("snap"),
    deckId: deck.id,
    createdAt: Date.now(),
    label,
    deck: structuredClone(deck),
  };
  await database.put("snapshots", snap);
  const all = await listSnapshots(deck.id);
  // Keep the newest MAX_SNAPSHOTS.
  for (const old of all.slice(MAX_SNAPSHOTS)) await database.delete("snapshots", old.id);
  return snap;
}

export async function listSnapshots(deckId: string): Promise<SnapshotRecord[]> {
  const all = await (await db()).getAllFromIndex("snapshots", "deckId", deckId);
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

/** Restores a snapshot; the current state is saved as a snapshot first, so restoring is reversible. */
export async function restoreSnapshot(snapshotId: string): Promise<Deck | undefined> {
  const database = await db();
  const snap = await database.get("snapshots", snapshotId);
  if (!snap) return undefined;
  const current = await getDeck(snap.deckId);
  if (current) await createSnapshot(current, "Перед восстановлением");
  const restored: Deck = { ...migrateDeck(snap.deck), id: snap.deckId, updatedAt: Date.now() };
  await putDeck(restored);
  return restored;
}

/* ── Storage usage ─────────────────────────────────────────────── */

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return null;
  const e = await navigator.storage.estimate();
  return { usage: e.usage ?? 0, quota: e.quota ?? 0 };
}
