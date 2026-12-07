"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Attribution } from "@/components/MediaFigure";
import type { MediaItem } from "@/data/types";
import { srcSetOf } from "@/lib/srcset";
import type { Locale } from "@/lib/i18n";

export type GalleryItem = MediaItem & { gameIds: string[] };

function Thumb({ item, locale, onOpen }: { item: GalleryItem; locale: Locale; onOpen: () => void }) {
  const [failed, setFailed] = useState(false);
  const title = item.title[locale];
  const ratio = String(Math.max(0.7, Math.min(item.width / item.height, 2)));
  return (
    <button type="button" onClick={onOpen} className="group relative mb-5 block w-full break-inside-avoid overflow-hidden border border-gold/15 bg-basalt text-left focus-visible:outline-2" aria-haspopup="dialog">
      <span className="relative block" style={{ aspectRatio: ratio }}>
        {item.src && !failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.src.replace(/\.webp$/, "-sm.webp")}
            alt={title}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            style={{ objectPosition: item.focus }}
            className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center p-4 text-center font-sans text-xs text-marble-dim">{locale === "ru" ? "Изображение недоступно" : "Image unavailable"}</span>
        )}
      </span>
      <span className="block border-t border-gold/10 px-4 py-3">
        <span className="block font-display text-lg leading-tight text-marble group-hover:text-gold-bright">{title}</span>
        <span className="mt-1 block font-sans text-[0.7rem] text-ash">{item.sourceName ?? item.credit}</span>
      </span>
    </button>
  );
}

export function GalleryGrid({
  items,
  locale,
  characters,
  games,
  labels,
}: {
  items: GalleryItem[];
  locale: Locale;
  characters: { id: string; name: string }[];
  games: { id: string; name: string }[];
  labels: {
    all: string;
    era: string;
    greek: string;
    norse: string;
    character: string;
    game: string;
    kind: string;
    screenshot: string;
    art: string;
    render: string;
    reset: string;
    none: string;
    shown: string;
    close: string;
    prev: string;
    next: string;
  };
}) {
  const [era, setEra] = useState<"all" | "greek" | "norse">("all");
  const [character, setCharacter] = useState("");
  const [game, setGame] = useState("");
  const [kind, setKind] = useState<"all" | "screenshot" | "art" | "render">("all");
  const [open, setOpen] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  const shown = items.filter(
    (m) =>
      (era === "all" || m.era === era) &&
      (!character || m.characters?.includes(character)) &&
      (!game || m.gameIds.includes(game)) &&
      (kind === "all" || m.kind === kind || (kind === "render" && m.kind === "concept")),
  );
  const current = open !== null ? shown[open] : null;

  const count = shown.length;
  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + count) % count)), [count]);
  const close = useCallback(() => {
    setOpen(null);
    lastFocus.current?.focus();
  }, []);

  useEffect(() => {
    if (open === null) return;
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close, step]);

  const selectCls = "min-h-10 border border-gold/25 bg-basalt px-3 font-sans text-sm text-marble focus:border-gold-bright";
  const filtered = era !== "all" || character || game || kind !== "all";

  return (
    <div>
      <div className="panel mb-10 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-[auto_1fr_1fr_auto_auto] lg:items-end">
        <div role="radiogroup" aria-label={labels.era} className="flex gap-1.5">
          {(["all", "greek", "norse"] as const).map((e) => (
            <button key={e} type="button" role="radio" aria-checked={era === e} className="chip" data-active={era === e} onClick={() => setEra(e)}>
              {e === "all" ? labels.all : e === "greek" ? labels.greek : labels.norse}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="label text-[0.6rem] text-ash">{labels.character}</span>
          <select className={selectCls} value={character} onChange={(e) => setCharacter(e.target.value)}>
            <option value="">{labels.all}</option>
            {characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label text-[0.6rem] text-ash">{labels.game}</span>
          <select className={selectCls} value={game} onChange={(e) => setGame(e.target.value)}>
            <option value="">{labels.all}</option>
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label text-[0.6rem] text-ash">{labels.kind}</span>
          <select className={selectCls} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            <option value="all">{labels.all}</option>
            <option value="screenshot">{labels.screenshot}</option>
            <option value="art">{labels.art}</option>
            <option value="render">{labels.render}</option>
          </select>
        </label>
        <button
          type="button"
          className="btn btn-ghost !min-h-10 !px-4 !py-2 !text-[0.68rem] disabled:opacity-40"
          disabled={!filtered}
          onClick={() => {
            setEra("all");
            setCharacter("");
            setGame("");
            setKind("all");
          }}
        >
          {labels.reset}
        </button>
      </div>

      <p className="mb-5 font-sans text-xs text-marble-dim" aria-live="polite">
        {labels.shown}: {shown.length}
      </p>

      {shown.length ? (
        <div className="columns-2 gap-5 md:columns-3 xl:columns-4">
          {shown.map((m, i) => (
            <Thumb
              key={m.id}
              item={m}
              locale={locale}
              onOpen={() => {
                lastFocus.current = document.activeElement as HTMLElement;
                setOpen(i);
              }}
            />
          ))}
        </div>
      ) : (
        <p className="panel p-8 text-center text-marble-dim">{labels.none}</p>
      )}

      {current && (
        <div role="dialog" aria-modal="true" aria-labelledby="lb-title" className="fixed inset-0 z-[80] flex flex-col bg-obsidian/96 backdrop-blur-sm" onClick={(e) => e.target === e.currentTarget && close()}>
          <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <p className="font-sans text-xs text-ash">
              {(open ?? 0) + 1} / {shown.length}
            </p>
            <button ref={closeRef} type="button" onClick={close} className="btn btn-ghost !min-h-10 !px-4 !py-2 !text-[0.68rem]">
              {labels.close} ✕
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-14 sm:px-20" onClick={(e) => e.target === e.currentTarget && close()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={current.id} src={current.src} srcSet={srcSetOf(current)} sizes="100vw" alt={current.title[locale]} width={current.width} height={current.height} className="max-h-full max-w-full object-contain shadow-[0_30px_80px_rgba(0,0,0,.6)]" />
            {shown.length > 1 && (
              <>
                <button type="button" onClick={() => step(-1)} aria-label={labels.prev} className="absolute left-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center border border-gold/30 bg-obsidian/70 text-xl text-gold-bright hover:bg-gold/10 sm:left-5">
                  ‹
                </button>
                <button type="button" onClick={() => step(1)} aria-label={labels.next} className="absolute right-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center border border-gold/30 bg-obsidian/70 text-xl text-gold-bright hover:bg-gold/10 sm:right-5">
                  ›
                </button>
              </>
            )}
          </div>
          <div className="mx-auto w-full max-w-3xl px-5 pb-6 pt-4 text-center">
            <h2 id="lb-title" className="font-display text-2xl text-marble">
              {current.title[locale]}
            </h2>
            <p className="mt-1 text-sm text-marble-dim">{current.caption[locale]}</p>
            <Attribution item={current} locale={locale} className="mt-2" />
          </div>
        </div>
      )}
    </div>
  );
}
