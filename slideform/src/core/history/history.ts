import { applyPatches, enablePatches, produceWithPatches, type Draft, type Patch } from "immer";

enablePatches();

export const HISTORY_LIMIT = 200;
const COALESCE_MS = 1200;

export type HistoryEntry = {
  label: string;
  patches: Patch[];
  inverse: Patch[];
  /** Consecutive edits with the same key (slider drags, nudges, typing) merge into one entry. */
  coalesce?: string;
  /** Where the change happened (slide id), to bring it into view on undo/redo. */
  focus?: string;
  at: number;
};

export type HistoryState = {
  past: HistoryEntry[];
  future: HistoryEntry[];
};

export const emptyHistory = (): HistoryState => ({ past: [], future: [] });

export type Recipe<T> = (draft: Draft<T>) => void;

/**
 * Pure undo/redo over immer patches.
 * - `record` applies a recipe and pushes an entry (or merges into the open coalesce group).
 * - Transactions are expressed by callers passing a shared `coalesce` key or by using `Transaction`.
 */
export function record<T>(
  value: T,
  h: HistoryState,
  label: string,
  recipe: Recipe<T>,
  opts: { coalesce?: string; focus?: string; now?: number } = {},
): { value: T; history: HistoryState; changed: boolean } {
  const [next, patches, inverse] = produceWithPatches(value, recipe);
  if (!patches.length) return { value, history: h, changed: false };
  const now = opts.now ?? Date.now();
  const last = h.past[h.past.length - 1];
  if (
    opts.coalesce &&
    last &&
    last.coalesce === opts.coalesce &&
    now - last.at < COALESCE_MS &&
    !h.future.length
  ) {
    const merged: HistoryEntry = {
      ...last,
      patches: [...last.patches, ...patches],
      inverse: [...inverse, ...last.inverse],
      at: now,
    };
    return { value: next, history: { past: [...h.past.slice(0, -1), merged], future: [] }, changed: true };
  }
  const entry: HistoryEntry = {
    label,
    patches,
    inverse,
    coalesce: opts.coalesce,
    focus: opts.focus,
    at: now,
  };
  const past = [...h.past, entry];
  if (past.length > HISTORY_LIMIT) past.splice(0, past.length - HISTORY_LIMIT);
  return { value: next, history: { past, future: [] }, changed: true };
}

export function undo<T>(
  value: T,
  h: HistoryState,
): { value: T; history: HistoryState; entry?: HistoryEntry } {
  const entry = h.past[h.past.length - 1];
  if (!entry) return { value, history: h };
  return {
    value: applyPatches(value as object, entry.inverse) as T,
    history: { past: h.past.slice(0, -1), future: [{ ...entry, coalesce: undefined }, ...h.future] },
    entry,
  };
}

export function redo<T>(
  value: T,
  h: HistoryState,
): { value: T; history: HistoryState; entry?: HistoryEntry } {
  const entry = h.future[0];
  if (!entry) return { value, history: h };
  return {
    value: applyPatches(value as object, entry.patches) as T,
    history: { past: [...h.past, entry], future: h.future.slice(1) },
    entry,
  };
}

/**
 * Groups several recorded steps into one history entry (AI operations, multi-step commands).
 * Usage: const t = new Transaction(value); t.apply(r1); t.apply(r2); record → t.commit(h, label).
 */
export class Transaction<T> {
  patches: Patch[] = [];
  inverse: Patch[] = [];
  constructor(public value: T) {}
  apply(recipe: Recipe<T>): T {
    const [next, p, inv] = produceWithPatches(this.value, recipe);
    this.value = next;
    this.patches.push(...p);
    this.inverse.unshift(...inv);
    return next;
  }
  commit(h: HistoryState, label: string, focus?: string, now = Date.now()): HistoryState {
    if (!this.patches.length) return h;
    const past = [...h.past, { label, patches: this.patches, inverse: this.inverse, focus, at: now }];
    if (past.length > HISTORY_LIMIT) past.splice(0, past.length - HISTORY_LIMIT);
    return { past, future: [] };
  }
}
