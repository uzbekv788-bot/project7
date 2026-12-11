import { create } from "zustand";
import type { GenerateRequest, OutlineItem, SlideEventSchema } from "@/core/ai/contract";
import { readSSE } from "@/core/ai/sse";
import { fitDeck, type DeckInput } from "@/core/overflow/fit";
import { uid } from "@/core/model/ids";
import type { Deck, Slide } from "@/core/model/types";
import { getStyle } from "@/core/styles/builtin";
import { ensureStyleFonts } from "@/core/text/fonts";
import { getMeasurer } from "@/core/text/measure";
import { z } from "zod";
import { useProjects } from "./projects";
import { toast } from "@/components/ui/toast";
import { fallbackMessage } from "@/core/ai/labels";

export type GenStatus = "idle" | "running" | "done" | "cancelled" | "error";

type Meta = { provider: string; model: string; fallbackFrom: string[] };
type SlidePayload = z.infer<typeof SlideEventSchema>;

type GenState = {
  status: GenStatus;
  request: GenerateRequest | null;
  title: string;
  plan: OutlineItem[];
  /** Received slides in index order (layout + semantic content). */
  inputs: DeckInput[];
  /** First fitted slide per received input, for live previews. */
  previews: Slide[];
  meta: Meta | null;
  warnings: string[];
  error: string | null;
  /** Set once the deck is saved (complete or partial). */
  deckId: string | null;
  start: (req: GenerateRequest) => Promise<void>;
  cancel: () => void;
  reset: () => void;
};

let controller: AbortController | null = null;

async function saveDeck(req: GenerateRequest, title: string, inputs: DeckInput[]): Promise<string> {
  const style = getStyle(req.styleId);
  await ensureStyleFonts(style);
  const fitted = fitDeck(inputs, { style, m: getMeasurer(), deckTitle: title, language: req.language });
  const now = Date.now();
  const deck: Deck = {
    id: uid("deck"),
    title,
    createdAt: now,
    updatedAt: now,
    styleId: style.id,
    language: req.language,
    slides: fitted.map((f) => f.slide),
    source: {
      kind: req.source.kind === "prompt" ? "prompt" : "text",
      name: req.source.title,
      mode: req.mode,
    },
    version: 1,
  };
  await useProjects.getState().add(deck, "Создано по AI");
  return deck.id;
}

export const useGeneration = create<GenState>((set, get) => ({
  status: "idle",
  request: null,
  title: "",
  plan: [],
  inputs: [],
  previews: [],
  meta: null,
  warnings: [],
  error: null,
  deckId: null,

  start: async (req) => {
    controller?.abort();
    const ac = new AbortController();
    controller = ac;
    set({
      status: "running",
      request: req,
      title: req.source.title ?? "",
      plan: [],
      inputs: [],
      previews: [],
      meta: null,
      warnings: [],
      error: null,
      deckId: null,
    });

    const style = getStyle(req.styleId);
    await ensureStyleFonts(style);
    const measurer = getMeasurer();

    const finish = async (status: "done" | "cancelled" | "error", message?: string) => {
      const { inputs, title } = get();
      let deckId: string | null = null;
      if (inputs.length > 0) {
        try {
          deckId = await saveDeck(req, title || req.source.title || "Презентация", inputs);
        } catch {
          set({ error: "Не удалось сохранить презентацию в браузере" });
        }
      }
      set({ status, deckId, error: message ?? get().error });
    };

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req),
        signal: ac.signal,
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        throw new Error((body as { error?: string } | null)?.error ?? `Ошибка ${res.status}`);
      }
      let streamError: string | null = null;
      await readSSE(res.body, (m) => {
        if (ac.signal.aborted) return;
        switch (m.event) {
          case "meta": {
            const meta = m.data as Meta;
            set({ meta });
            const note = fallbackMessage(meta);
            if (note) toast({ tone: "warn", ...note });
            break;
          }
          case "outline": {
            const o = m.data as { title: string; items: OutlineItem[] };
            set({ title: o.title, plan: o.items });
            break;
          }
          case "slide": {
            const p = m.data as SlidePayload;
            const input: DeckInput = { layoutId: p.layoutId, content: p.content };
            const preview = fitDeck([input], {
              style,
              m: measurer,
              deckTitle: get().title,
              language: req.language,
            })[0]?.slide;
            set((s) => ({
              inputs: [...s.inputs, input],
              previews: preview ? [...s.previews, preview] : s.previews,
            }));
            break;
          }
          case "warning":
            set((s) => ({ warnings: [...s.warnings, (m.data as { message: string }).message] }));
            break;
          case "error":
            streamError = (m.data as { message: string }).message;
            break;
          default:
            break;
        }
      });
      if (streamError) throw new Error(streamError);
      await finish("done");
    } catch (e) {
      if (ac.signal.aborted) {
        await finish("cancelled");
      } else {
        await finish("error", e instanceof Error ? e.message : "Генерация не удалась");
      }
    } finally {
      if (controller === ac) controller = null;
    }
  },

  cancel: () => {
    controller?.abort();
  },

  reset: () => {
    controller?.abort();
    controller = null;
    set({
      status: "idle",
      request: null,
      title: "",
      plan: [],
      inputs: [],
      previews: [],
      meta: null,
      warnings: [],
      error: null,
      deckId: null,
    });
  },
}));
