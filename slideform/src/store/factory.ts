import { demoDeck } from "@/core/demo/decks";
import { uid } from "@/core/model/ids";
import type { Deck } from "@/core/model/types";
import { fitDeck } from "@/core/overflow/fit";
import { getStyle } from "@/core/styles/builtin";
import { ensureStyleFonts } from "@/core/text/fonts";
import { getMeasurer } from "@/core/text/measure";

/** Builds the sample deck (browser: waits for fonts so that fitting uses real metrics). */
export async function createDemoDeck(lang: "ru" | "en" = "ru", styleId = "editorial"): Promise<Deck> {
  const style = getStyle(styleId);
  await ensureStyleFonts(style);
  const d = demoDeck(lang);
  const fitted = fitDeck(d.slides, { style, m: getMeasurer(), deckTitle: d.title, language: lang });
  const now = Date.now();
  return {
    id: uid("deck"),
    title: d.title,
    createdAt: now,
    updatedAt: now,
    styleId,
    language: lang,
    slides: fitted.map((f) => f.slide),
    source: { kind: "prompt", mode: "rewrite" },
    version: 1,
  };
}
