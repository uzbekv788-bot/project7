"use client";

import { useState } from "react";
import type { MediaItem } from "@/data/types";
import type { Locale } from "@/lib/i18n";

type Labels = { credit: string; license: string; source: string; unavailable: string; unavailableBody: string };

const L: Record<Locale, Labels> = {
  ru: {
    credit: "Автор",
    license: "Лицензия",
    source: "Источник",
    unavailable: "Изображение недоступно",
    unavailableBody: "Файл не удалось загрузить. Оригинал доступен по ссылке на источник.",
  },
  en: {
    credit: "Credit",
    license: "Licence",
    source: "Source",
    unavailable: "Image unavailable",
    unavailableBody: "The file could not be loaded. The original is available from the source link.",
  },
};

/** Licence line shared by figures, the lightbox and the sources page. */
export function Attribution({ item, locale, className = "" }: { item: MediaItem; locale: Locale; className?: string }) {
  const t = L[locale];
  return (
    <p className={`font-sans text-[0.72rem] leading-relaxed text-ash ${className}`}>
      {item.credit && (
        <>
          {t.credit}: {item.credit}
        </>
      )}
      {item.license && <> · {item.license === "Public domain" ? (locale === "ru" ? "Общественное достояние" : "Public domain") : item.license}</>}
      {item.sourceUrl && (
        <>
          {" · "}
          <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-gold/40 underline-offset-2 hover:text-gold-bright">
            {t.source}: Wikimedia Commons ↗
          </a>
        </>
      )}
    </p>
  );
}

/** A captioned image with attribution and a visible fallback when the file fails. */
export function MediaFigure({
  item,
  locale,
  aspect = "aspect-[4/5]",
  small = false,
  showCaption = true,
  className = "",
  fit = "cover",
}: {
  item: MediaItem;
  locale: Locale;
  aspect?: string;
  small?: boolean;
  showCaption?: boolean;
  className?: string;
  fit?: "cover" | "contain";
}) {
  const [failed, setFailed] = useState(false);
  const t = L[locale];
  const title = item.title[locale];
  const src = item.src && small ? item.src.replace(/\.webp$/, "-sm.webp") : item.src;
  return (
    <figure className={className}>
      <div className={`relative overflow-hidden border border-gold/15 bg-basalt ${aspect}`}>
        {src && !failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={title}
            width={item.width || undefined}
            height={item.height || undefined}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className={`h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"}`}
          />
        ) : (
          <div role="img" aria-label={t.unavailable} className="grid h-full w-full place-items-center p-6 text-center">
            <div>
              <p className="label text-gold">{t.unavailable}</p>
              <p className="mt-2 font-sans text-xs text-marble-dim">{t.unavailableBody}</p>
            </div>
          </div>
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

/** Shown in place of copyrighted game screenshots, which the site does not bundle. */
export function OfficialImageFallback({
  title,
  body,
  link,
  linkLabel,
  className = "",
}: {
  title: string;
  body: string;
  link?: string;
  linkLabel?: string;
  className?: string;
}) {
  return (
    <div className={`relative grid place-items-center overflow-hidden border border-dashed border-gold/30 bg-basalt/80 p-8 text-center ${className}`}>
      <svg viewBox="0 0 48 48" width="40" height="40" className="text-gold/70" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
        <rect x="6" y="10" width="36" height="28" rx="2" />
        <path d="m10 32 9-9 7 7 5-5 7 7M6 6l36 36" />
      </svg>
      <p className="label mt-4 text-gold">{title}</p>
      <p className="mx-auto mt-2 max-w-sm font-sans text-xs leading-relaxed text-marble-dim">{body}</p>
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-5 !min-h-10 !px-4 !py-2 !text-[0.68rem]">
          {linkLabel} ↗
        </a>
      )}
    </div>
  );
}
