"use client";

import { create } from "zustand";
import type { Deck } from "@/core/model/types";
import * as repo from "./projects-repo";

type ProjectsState = {
  decks: Deck[];
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  add: (deck: Deck, snapshotLabel?: string) => Promise<Deck>;
  rename: (id: string, title: string) => Promise<void>;
  duplicate: (id: string) => Promise<Deck | undefined>;
  remove: (id: string) => Promise<repo.DeletedDeck | undefined>;
  undoRemove: (d: repo.DeletedDeck) => Promise<void>;
  replace: (deck: Deck) => void;
};

const sortDecks = (d: Deck[]) => [...d].sort((a, b) => b.updatedAt - a.updatedAt);

export const useProjects = create<ProjectsState>((set, get) => ({
  decks: [],
  loaded: false,
  error: null,
  load: async () => {
    try {
      set({ decks: await repo.listDecks(), loaded: true, error: null });
    } catch (e) {
      set({ loaded: true, error: e instanceof Error ? e.message : "Хранилище недоступно" });
    }
  },
  add: async (deck, snapshotLabel = "Создано") => {
    await repo.putDeck(deck);
    await repo.createSnapshot(deck, snapshotLabel);
    set({ decks: sortDecks([deck, ...get().decks.filter((d) => d.id !== deck.id)]) });
    return deck;
  },
  rename: async (id, title) => {
    const prev = get().decks;
    // Optimistic update.
    set({ decks: prev.map((d) => (d.id === id ? { ...d, title: title.trim() || d.title } : d)) });
    const saved = await repo.renameDeck(id, title);
    if (saved) get().replace(saved);
  },
  duplicate: async (id) => {
    const copy = await repo.duplicateDeck(id);
    if (copy) set({ decks: sortDecks([copy, ...get().decks]) });
    return copy;
  },
  remove: async (id) => {
    set({ decks: get().decks.filter((d) => d.id !== id) });
    return repo.deleteDeck(id);
  },
  undoRemove: async (d) => {
    await repo.restoreDeleted(d);
    set({ decks: sortDecks([d.deck, ...get().decks.filter((x) => x.id !== d.deck.id)]) });
  },
  replace: (deck) => set({ decks: sortDecks(get().decks.map((d) => (d.id === deck.id ? deck : d))) }),
}));
