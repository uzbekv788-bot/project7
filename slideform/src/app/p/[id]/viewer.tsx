"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { AppHeader } from "@/components/shell/app-header";
import { SlideView } from "@/components/slide/slide-view";
import { Skeleton } from "@/components/ui";
import type { Deck } from "@/core/model/types";
import { getStyle } from "@/core/styles/builtin";
import { getDeck } from "@/store/projects-repo";

// Temporary read-only view; the editor replaces it in stage 5.
export function DeckViewer({ id }: { id: string }) {
  const [deck, setDeck] = useState<Deck | null | undefined>(undefined);
  useEffect(() => {
    getDeck(id).then((d) => setDeck(d ?? null));
  }, [id]);
  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto max-w-[1080px] px-4 py-8 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
          <ArrowLeft className="size-4" aria-hidden /> Проекты
        </Link>
        {deck === undefined ? (
          <Skeleton className="mt-6 aspect-video w-full" />
        ) : deck === null ? (
          <p className="mt-6 text-muted">Презентация не найдена.</p>
        ) : (
          <>
            <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em]" data-testid="deck-title">
              {deck.title}
            </h1>
            <div className="mt-6 space-y-6">
              {deck.slides.map((s) => (
                <SlideView
                  key={s.id}
                  slide={s}
                  style={getStyle(deck.styleId)}
                  interactive
                  className="shadow-slide"
                />
              ))}
            </div>
          </>
        )}
      </main>
    </>
  );
}
