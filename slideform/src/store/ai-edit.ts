import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { EditOp, EditResponse } from "@/core/ai/contract";
import { compactDeck } from "@/core/ai/compact";
import type { Scope } from "@/core/ai/scope";
import { useEditor } from "./editor";
import { useAiPrefs } from "./ai-prefs";
import { toast } from "@/components/ui/toast";
import { fallbackMessage } from "@/core/ai/labels";
import { applyEditOps, styleAfter } from "@/core/ai/apply";
import { getStyle } from "@/core/styles/builtin";
import { ensureStyleFonts } from "@/core/text/fonts";
import { getMeasurer } from "@/core/text/measure";

export type EditStatus = "idle" | "running" | "ready" | "error";

export type HistoryItem = { command: string; scope: Scope; at: number };

type AiEdit = {
  status: EditStatus;
  scope: Scope;
  command: string;
  result: { ops: EditOp[]; summary: string; meta: EditResponse["meta"] } | null;
  error: string | null;
  history: HistoryItem[];
  /** Sends the command to /api/edit. Nothing is applied to the deck here (stage 6.6). */
  run: (scope: Scope, command: string, targetIds: string[]) => Promise<void>;
  clearResult: () => void;
  /** Applies the pending operations to the current deck as one undoable step. */
  applyPending: () => Promise<void>;
  setScope: (scope: Scope) => void;
  setCommand: (command: string) => void;
};

const HISTORY_LIMIT = 30;

export const useAiEdit = create<AiEdit>()(
  persist(
    (set, get) => ({
      status: "idle",
      scope: "slide",
      command: "",
      result: null,
      error: null,
      history: [],

      run: async (scope, command, targetIds) => {
        const text = command.trim();
        const deck = useEditor.getState().deck;
        if (!text || !deck) return;
        const prefs = useAiPrefs.getState();
        set({ status: "running", scope, command: text, result: null, error: null });
        try {
          const res = await fetch("/api/edit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              scope,
              command: text,
              targetIds,
              deck: compactDeck(deck),
              language: deck.language,
              provider: prefs.provider,
              fallback: prefs.fallback,
            }),
          });
          const body = (await res.json().catch(() => null)) as
            (Partial<EditResponse> & { error?: string }) | null;
          if (!res.ok || !body?.ops || !body.meta || !body.summary) {
            throw new Error(body?.error ?? `Ошибка ${res.status}`);
          }
          const entry: HistoryItem = { command: text, scope, at: Date.now() };
          const note = fallbackMessage(body.meta);
          if (note) toast({ tone: "warn", ...note });
          set({
            status: "ready",
            result: { ops: body.ops, summary: body.summary, meta: body.meta },
            history: [entry, ...get().history.filter((h) => h.command !== text || h.scope !== scope)].slice(
              0,
              HISTORY_LIMIT,
            ),
          });
        } catch (e) {
          set({ status: "error", error: e instanceof Error ? e.message : "Запрос не выполнен" });
        }
      },

      clearResult: () => set({ status: "idle", result: null, error: null }),

      applyPending: async () => {
        const { result, command } = get();
        const deck = useEditor.getState().deck;
        if (!result || !deck) return;
        await ensureStyleFonts(getStyle(styleAfter(deck, result.ops)));
        const r = applyEditOps(deck, result.ops, getMeasurer());
        useEditor.getState().replaceDeck(`AI: ${command}`, r.deck);
        set({ status: "idle", result: null, error: null });
        toast({
          title: r.applied ? `Применено операций: ${r.applied}` : "Ничего не изменилось",
          description: r.skipped.length
            ? `Пропущено: ${r.skipped.length} (объекты уже не существуют)`
            : "Отмена — Ctrl+Z",
        });
      },
      setScope: (scope) => set({ scope }),
      setCommand: (command) => set({ command }),
    }),
    {
      name: "slideform.ai-history",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ history: s.history }),
    },
  ),
);
