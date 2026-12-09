import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Deck } from "@/core/model/types";
import type { Style } from "@/core/styles/types";

export type AssetRecord = { id: string; blob: Blob; type: string; createdAt: number };
export type SnapshotRecord = { id: string; deckId: string; createdAt: number; label: string; deck: Deck };

interface SlideformDB extends DBSchema {
  decks: { key: string; value: Deck; indexes: { updatedAt: number } };
  assets: { key: string; value: AssetRecord };
  styles: { key: string; value: Style };
  snapshots: { key: string; value: SnapshotRecord; indexes: { deckId: string } };
}

export const DB_NAME = "slideform";
export const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<SlideformDB>> | null = null;

export function db(): Promise<IDBPDatabase<SlideformDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SlideformDB>(DB_NAME, DB_VERSION, {
      upgrade(database, oldVersion) {
        // Migrations run in order; each block upgrades from the previous version.
        if (oldVersion < 1) {
          const decks = database.createObjectStore("decks", { keyPath: "id" });
          decks.createIndex("updatedAt", "updatedAt");
          database.createObjectStore("assets", { keyPath: "id" });
          database.createObjectStore("styles", { keyPath: "id" });
          const snaps = database.createObjectStore("snapshots", { keyPath: "id" });
          snaps.createIndex("deckId", "deckId");
        }
      },
    });
  }
  return dbPromise;
}

/** Test helper: close and forget the cached connection. */
export async function resetDbConnection() {
  const p = dbPromise;
  dbPromise = null;
  if (p) (await p).close();
}
