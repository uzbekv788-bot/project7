"use client";

import { create } from "zustand";
import { emptyHistory, record, redo, undo, type HistoryState, type Recipe } from "@/core/history/history";
import type { Deck, Frame, LayoutId, Slide, SlideElement } from "@/core/model/types";
import { getStyle } from "@/core/styles/builtin";
import { ensureStyleFonts } from "@/core/text/fonts";
import { getMeasurer } from "@/core/text/measure";
import { adaptContent } from "@/core/edit/adapt";
import { relayoutDeck, relayoutSlide } from "@/core/edit/relayout";
import { replaceSlide } from "@/core/edit/ops";
import type { FitNote } from "@/core/overflow/fit";

export type SaveState = "saved" | "saving" | "dirty" | "error";

type ApplyOpts = { coalesce?: string; focus?: string };

export type EditorState = {
  deck: Deck | null;
  history: HistoryState;
  slideId: string | null;
  selection: string[];
  editingId: string | null;
  /** Transient changes while dragging, resizing or scrubbing a slider (not in history until committed). */
  gesture: Record<string, { frame?: Frame; fontScale?: number }> | null;
  /** In-memory clipboard for copy/paste of elements. */
  clipboard: SlideElement[];
  zoom: number;

  saveState: SaveState;
  /** Bumped by actions that change many slides at once, to animate re-layout. */
  relayoutTick: number;

  load: (deck: Deck) => void;
  reset: () => void;
  apply: (label: string, recipe: Recipe<Deck>, opts?: ApplyOpts) => boolean;
  undo: () => void;
  redo: () => void;

  setSlide: (id: string) => void;
  select: (ids: string[]) => void;
  toggleSelect: (id: string) => void;
  setEditing: (id: string | null) => void;
  setGesture: (g: EditorState["gesture"]) => void;
  setClipboard: (els: SlideElement[]) => void;
  setZoom: (z: number) => void;
  setSaveState: (s: SaveState) => void;

  /** Change the current slide's layout (re-flows content, keeps manual edits). */
  setLayout: (slideId: string, layoutId: LayoutId) => Promise<FitNote[]>;
  /** Re-run layout + overflow control for one slide. */
  refitSlide: (slideId: string, label?: string) => Promise<FitNote[]>;
  setDeckStyle: (styleId: string) => Promise<void>;
  /** Replaces slides and style as ONE history entry (used for AI edits, so Undo reverts all of it). */
  replaceDeck: (label: string, next: Deck) => void;
};

const fitBase = (deck: Deck) => {
  const style = getStyle(deck.styleId);
  return { style, m: getMeasurer(), deckTitle: deck.title, language: deck.language };
};

export const useEditor = create<EditorState>((set, get) => ({
  deck: null,
  history: emptyHistory(),
  slideId: null,
  selection: [],
  editingId: null,
  gesture: null,
  clipboard: [],
  zoom: 1,
  saveState: "saved",
  relayoutTick: 0,

  load: (deck) =>
    set({
      deck,
      history: emptyHistory(),
      slideId: deck.slides[0]?.id ?? null,
      selection: [],
      editingId: null,
      gesture: null,
      saveState: "saved",
    }),
  reset: () => set({ deck: null, history: emptyHistory(), slideId: null, selection: [], editingId: null }),

  apply: (label, recipe, opts = {}) => {
    const { deck, history, slideId } = get();
    if (!deck) return false;
    const r = record(deck, history, label, recipe, { ...opts, focus: opts.focus ?? slideId ?? undefined });
    if (!r.changed) return false;
    set({ deck: r.value, history: r.history, saveState: "dirty" });
    get().select(get().selection); // drop ids that no longer exist
    return true;
  },

  undo: () => {
    const { deck, history } = get();
    if (!deck) return;
    const r = undo(deck, history);
    if (!r.entry) return;
    set({ deck: r.value, history: r.history, saveState: "dirty", editingId: null });
    afterTimeTravel(r.entry.focus);
  },
  redo: () => {
    const { deck, history } = get();
    if (!deck) return;
    const r = redo(deck, history);
    if (!r.entry) return;
    set({ deck: r.value, history: r.history, saveState: "dirty", editingId: null });
    afterTimeTravel(r.entry.focus);
  },

  setSlide: (id) => {
    if (get().slideId === id) return;
    set({ slideId: id, selection: [], editingId: null });
  },
  select: (ids) => {
    const { deck, slideId, selection } = get();
    const slide = deck?.slides.find((s) => s.id === slideId);
    const valid = ids.filter((id) => slide?.elements.some((e) => e.id === id && !e.decor));
    if (valid.length === selection.length && valid.every((v, i) => v === selection[i])) return;
    set({ selection: valid, editingId: valid.includes(get().editingId ?? "") ? get().editingId : null });
  },
  toggleSelect: (id) => {
    const sel = get().selection;
    get().select(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  },
  setEditing: (id) => set({ editingId: id, ...(id ? { selection: [id] } : {}) }),
  setGesture: (g) => set({ gesture: g }),
  setClipboard: (els) => set({ clipboard: els }),
  setZoom: (zoom) => set({ zoom: Math.min(2, Math.max(0.5, Math.round(zoom * 100) / 100)) }),
  setSaveState: (saveState) => set({ saveState }),

  setLayout: async (slideId, layoutId) => {
    const deck = get().deck;
    const slide = deck?.slides.find((s) => s.id === slideId);
    if (!deck || !slide) return [];
    await ensureStyleFonts(getStyle(deck.styleId));
    const index = deck.slides.indexOf(slide);
    const content = adaptContent(slide.content, slide.layoutId, layoutId);
    // A layout chosen by hand resets manual positions of slotted elements.
    const base: Slide = {
      ...slide,
      content,
      elements: slide.elements.map((e) => (e.slot ? { ...e, locked: false } : e)),
    };
    const r = relayoutSlide(base, { ...fitBase(deck), index, total: deck.slides.length }, layoutId);
    get().apply("Смена макета", (d) => replaceSlide(d, slideId, r.slides), { focus: slideId });
    set({ relayoutTick: get().relayoutTick + 1 });
    return r.notes;
  },

  refitSlide: async (slideId, label = "Подгонка слайда") => {
    const deck = get().deck;
    const slide = deck?.slides.find((s) => s.id === slideId);
    if (!deck || !slide) return [];
    await ensureStyleFonts(getStyle(deck.styleId));
    const index = deck.slides.indexOf(slide);
    const base: Slide = {
      ...slide,
      elements: slide.elements.map((e) => (e.slot ? { ...e, locked: false } : e)),
    };
    const r = relayoutSlide(base, { ...fitBase(deck), index, total: deck.slides.length });
    get().apply(label, (d) => replaceSlide(d, slideId, r.slides), { focus: slideId });
    return r.notes;
  },

  replaceDeck: (label, next) => {
    const cur = get().slideId;
    const focus = next.slides.some((s) => s.id === cur) ? cur : next.slides[0]?.id;
    get().apply(
      label,
      (d) => {
        d.slides = next.slides;
        d.styleId = next.styleId;
      },
      { focus: focus ?? undefined },
    );
  },
  setDeckStyle: async (styleId) => {
    const deck = get().deck;
    if (!deck || deck.styleId === styleId) return;
    const style = getStyle(styleId);
    await ensureStyleFonts(style);
    const next = relayoutDeck({ ...deck, styleId }, getMeasurer(), style);
    get().apply("Смена стиля", (d) => {
      d.styleId = styleId;
      d.slides = next.slides;
    });
    set({ relayoutTick: get().relayoutTick + 1 });
  },
}));

function afterTimeTravel(focus?: string) {
  const s = useEditor.getState();
  const slides = s.deck?.slides ?? [];
  if (focus && slides.some((x) => x.id === focus)) {
    if (s.slideId !== focus) useEditor.setState({ slideId: focus, selection: [] });
  } else if (!slides.some((x) => x.id === s.slideId)) {
    useEditor.setState({ slideId: slides[0]?.id ?? null, selection: [] });
  }
  s.select(useEditor.getState().selection);
}

/** Current slide selector. */
export const selectSlide = (s: EditorState): Slide | undefined =>
  s.deck?.slides.find((x) => x.id === s.slideId);
