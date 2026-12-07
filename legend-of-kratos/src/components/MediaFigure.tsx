"use client";

import { useState } from "react";
import { CharacterEmblem } from "@/components/characters/CharacterEmblem";
import type { MediaItem, SigilKey } from "@/data/types";
import type { Locale } from "@/lib/i18n";
import { srcSetOf } from "@/lib/srcset";

type Labels = { unavailable: string; unavailableBody: string };

const L: Record<Locale, Labels> = {
  ru: {
    unavailable: "Изображение недоступно",
    unavailableBody: "Официальное изображение будет добавлено.",
  },
  en: {
    unavailable: "Image unavailable",
    unavailableBody: "An official image will be added.",
  },
};

/** Discreet copyright line shared by figures and the lightbox. */
export function Attribution({ item, className = "" }: { item: MediaItem; locale?: Locale; className?: string }) {
  return <p className={`font-sans text-[0.66rem] leading-relaxed text-ash/80 ${className}`}>{item.credit}</p>;
}

/** The clean empty state used wherever no genuine game image exists yet. */
export function ImageUnavailable({ locale, className = "", compact = false }: { locale: Locale; className?: string; compact?: boolean }) {
  const t = L[locale];
  return (
    <div role="img" aria-label={t.unavailable} className={`grid h-full w-full place-items-center bg-[radial-gradient(70%_60%_at_50%_40%,rgba(201,162,74,.07),transparent_70%)] p-4 text-center ${className}`}>
      <div>
        <svg viewBox="0 0 48 48" width={compact ? 26 : 34} height={compact ? 26 : 34} className="mx-auto text-gold/45" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
          <rect x="7" y="11" width="34" height="26" rx="1.5" />
          <path d="m11 31 8-8 6 6 5-5 7 7" />
          <circle cx="31" cy="19" r="2.4" />
        </svg>
        <p className={`label mt-3 text-gold/80 ${compact ? "text-[0.58rem]" : ""}`}>{t.unavailable}</p>
        {!compact && <p className="mt-1.5 font-sans text-[0.7rem] text-marble-dim">{t.unavailableBody}</p>}
      </div>
    </div>
  );
}

/** A captioned image with attribution and a clean fallback when there is no file. */
export function MediaFigure({
  item,
  locale,
  aspect = "aspect-[16/9]",
  small = false,
  showCaption = true,
  className = "",
  fit = "cover",
  priority = false,
  sizes = "(min-width: 1024px) 60vw, 100vw",
}: {
  item: MediaItem;
  locale: Locale;
  aspect?: string;
  small?: boolean;
  showCaption?: boolean;
  className?: string;
  fit?: "cover" | "contain";
  priority?: boolean;
  /** Rendered width hint for the responsive sources. */
  sizes?: string;
}) {
  const [failed, setFailed] = useState(false);
  const title = item.title[locale];
  const src = small ? item.src.replace(/\.webp$/, "-sm.webp") : item.src;
  return (
    <figure className={className}>
      <div className={`relative overflow-hidden border border-gold/15 bg-basalt ${aspect}`}>
        {!failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            srcSet={small ? undefined : srcSetOf(item)}
            sizes={small ? undefined : sizes}
            alt={title}
            width={item.width}
            height={item.height}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            onError={() => setFailed(true)}
            style={{ objectPosition: item.focus }}
            className={`h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"}`}
          />
        ) : (
          <ImageUnavailable locale={locale} />
        )}
      </div>
      {showCaption && (
        <figcaption className="mt-3">
          <span className="block font-display text-lg leading-snug text-marble">{title}</span>
          <span className="mt-1 block text-sm text-marble-dim">{item.caption[locale]}</span>
          <Attribution item={item} locale={locale} className="mt-2" />
        </figcaption>
      )}
    </figure>
  );
}

/** A character portrait: the official image when one exists, else the character's emblem card. */
export function Portrait({
  item,
  locale,
  name,
  className = "",
  small = true,
  compact = false,
  priority = false,
  emblem,
}: {
  item?: MediaItem;
  locale: Locale;
  name: string;
  className?: string;
  small?: boolean;
  compact?: boolean;
  priority?: boolean;
  emblem?: { sigil: SigilKey; era: "greek" | "norse" };
}) {
  const [failed, setFailed] = useState(false);
  if (!item || failed)
    return emblem ? (
      <CharacterEmblem sigil={emblem.sigil} era={emblem.era} name={name} size={compact ? "sm" : "lg"} className={className} />
    ) : (
      <ImageUnavailable locale={locale} compact={compact} className={className} />
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={small ? item.src.replace(/\.webp$/, "-sm.webp") : item.src}
      srcSet={small ? undefined : srcSetOf(item)}
      sizes={small ? undefined : "(min-width: 640px) 288px, 224px"}
      alt={name}
      width={item.width}
      height={item.height}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      style={{ objectPosition: item.focus }}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
