"use client";

import { SlideView } from "@/components/slide/slide-view";
import type { Deck } from "@/core/model/types";
import { getStyle } from "@/core/styles/builtin";
import { cn } from "@/lib/cn";

export function DeckThumb({ deck, className }: { deck: Deck; className?: string }) {
  const slide = deck.slides[0];
  const style = getStyle(deck.styleId);
  if (!slide)
    return (
      <div
        className={cn(
          "flex aspect-video w-full items-center justify-center rounded-[6px] bg-surface-2 text-xs text-subtle",
          className,
        )}
      >
        Пустая презентация
      </div>
    );
  return (
    <SlideView
      slide={slide}
      style={style}
      className={className}
      locale={deck.language === "en" ? "en-US" : "ru-RU"}
    />
  );
}
