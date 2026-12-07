"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { setSearchParams, useSearchParam } from "@/lib/client-hooks";
import { readSearch } from "@/lib/url";

export type TLEvent = {
  id: string;
  era: "greek" | "norse" | "transition";
  game: string;
  gameLabel: string;
  title: string;
  what: string;
  why: string;
  consequences: string;
  who: { id: string; name: string }[];
};
export type TLChapter = { id: string; era: TLEvent["era"]; title: string; subtitle: string; events: TLEvent[] };
export type TLGame = { id: string; title: string; short: string; year: number; chrono: number; era: string; platforms: string; summary: string; official?: string };

type Labels = {
  all: string;
  greek: string;
  norse: string;
  transition: string;
  era: string;
  game: string;
  games: string;
  expandAll: string;
  collapseAll: string;
  expand: string;
  collapse: string;
  why: string;
  consequences: string;
  who: string;
  storyOrder: string;
  releaseOrder: string;
  openHistory: string;
  none: string;
  reset: string;
  official: string;
  chapter: string;
};

export function TimelineView({
  chapters,
  games,
  labels,
  profileBase,
  historyBase,
}: {
  chapters: TLChapter[];
  games: TLGame[];
  labels: Labels;
  profileBase: string;
  historyBase: string;
}) {
  const [era, setEra] = useState<"all" | TLEvent["era"]>("all");
  const param = useSearchParam("game");
  const game = param && games.some((x) => x.id === param) ? param : "all";
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [order, setOrder] = useState<"story" | "release">("story");

  // Arriving from a game link (?game=) scrolls straight to the filtered events.
  useEffect(() => {
    const g = new URLSearchParams(readSearch()).get("game");
    if (g && games.some((x) => x.id === g)) requestAnimationFrame(() => document.getElementById("tl-events")?.scrollIntoView({ block: "start" }));
  }, [games]);

  const setGameUrl = (g: string) => setSearchParams({ game: g === "all" ? null : g });

  const shown = useMemo(
    () =>
      chapters
        .map((c) => ({ ...c, events: c.events.filter((e) => (era === "all" || e.era === era) && (game === "all" || e.game === game)) }))
        .filter((c) => c.events.length > 0),
    [chapters, era, game],
  );
  const allIds = shown.flatMap((c) => c.events.map((e) => e.id));
  const allOpen = allIds.length > 0 && allIds.every((id) => open.has(id));
  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const sortedGames = [...games].sort((a, b) => (order === "story" ? a.chrono - b.chrono : a.year - b.year || a.chrono - b.chrono));
  const selected = games.find((g) => g.id === game);

  return (
    <div>
      {/* Games strip */}
      <section aria-labelledby="tl-games" className="mb-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <h2 id="tl-games" className="font-display text-3xl text-marble">
            {labels.games}
          </h2>
          <div role="group" aria-label={labels.games} className="flex gap-2">
            <button type="button" className="chip" aria-pressed={order === "story"} onClick={() => setOrder("story")}>
              {labels.storyOrder}
            </button>
            <button type="button" className="chip" aria-pressed={order === "release"} onClick={() => setOrder("release")}>
              {labels.releaseOrder}
            </button>
          </div>
        </div>
        <ol className="-mx-[var(--edge)] flex snap-x gap-3 overflow-x-auto px-[var(--edge)] pb-4">
          {sortedGames.map((g, i) => {
            const on = game === g.id;
            return (
              <li key={g.id} className="w-56 shrink-0 snap-start">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setGameUrl(on ? "all" : g.id)}
                  className={`h-full w-full border p-4 text-left transition-colors ${
                    on ? "border-gold bg-gold/10" : g.era === "norse" ? "border-frost/20 bg-basalt hover:border-frost/50" : "border-gold/15 bg-basalt hover:border-gold/50"
                  }`}
                >
                  <span className="font-sans text-[0.68rem] tabular-nums text-ash">
                    {String(i + 1).padStart(2, "0")} · {g.year}
                  </span>
                  <span className={`mt-2 block font-display text-xl leading-tight ${on ? "text-gold-bright" : "text-marble"}`}>{g.short}</span>
                  <span className="mt-1 block font-sans text-[0.7rem] text-marble-dim">{g.platforms}</span>
                </button>
              </li>
            );
          })}
        </ol>
        {selected && (
          <div className="panel mt-4 p-6">
            <p className="label text-gold">{selected.title}</p>
            <p className="mt-2 max-w-3xl text-marble-dim">{selected.summary}</p>
            {selected.official && (
              <a href={selected.official} target="_blank" rel="noopener noreferrer" className="label mt-4 inline-block text-[0.68rem] text-gold hover:text-gold-bright">
                {labels.official} ↗
              </a>
            )}
          </div>
        )}
      </section>

      {/* Filters */}
      <div id="tl-events" className="panel z-20 mb-12 flex scroll-mt-28 flex-col gap-3 p-4 md:sticky md:top-[calc(var(--header-h)+0.5rem)] md:flex-row md:items-center">
        <div role="group" aria-label={labels.era} className="flex flex-wrap gap-2">
          {(["all", "greek", "transition", "norse"] as const).map((v) => (
            <button key={v} type="button" className="chip" aria-pressed={era === v} onClick={() => setEra(v)}>
              {labels[v]}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 md:ml-4">
          <span className="label text-[0.66rem] text-ash">{labels.game}</span>
          <select
            value={game}
            onChange={(e) => setGameUrl(e.target.value)}
            className="h-9 border border-gold/25 bg-obsidian px-2 font-sans text-sm text-marble focus:border-gold focus:outline-none"
          >
            <option value="all">{labels.all}</option>
            {[...games].sort((a, b) => a.chrono - b.chrono).map((g) => (
              <option key={g.id} value={g.id}>
                {g.short}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-ghost !min-h-9 !px-4 !py-1.5 !text-[0.66rem] md:ml-auto"
          onClick={() => setOpen(allOpen ? new Set() : new Set(allIds))}
          aria-expanded={allOpen}
        >
          {allOpen ? labels.collapseAll : labels.expandAll}
        </button>
      </div>

      {shown.length === 0 && (
        <div className="panel p-10 text-center">
          <p className="text-marble-dim">{labels.none}</p>
          <button type="button" className="btn btn-ghost mt-6" onClick={() => { setEra("all"); setGameUrl("all"); }}>
            {labels.reset}
          </button>
        </div>
      )}

      <div className="relative">
        <div aria-hidden className="absolute bottom-0 left-[0.6rem] top-0 w-px bg-gradient-to-b from-gold/50 via-gold/20 to-frost/40 sm:left-[7.6rem]" />
        {shown.map((c) => (
          <section key={c.id} aria-labelledby={`tl-${c.id}`} className="relative mb-14">
            <h3 id={`tl-${c.id}`} className="mb-6 pl-8 sm:pl-[9.5rem]">
              <span className={`label block text-[0.66rem] ${c.era === "norse" ? "text-frost" : c.era === "transition" ? "text-parchment" : "text-gold"}`}>
                {labels.chapter} · {labels[c.era]}
              </span>
              <span className="mt-1 block font-display text-3xl text-marble">{c.title}</span>
              <span className="block font-italic text-lg italic text-marble-dim">{c.subtitle}</span>
            </h3>
            <ol className="space-y-3">
              {c.events.map((e) => {
                const isOpen = open.has(e.id);
                return (
                  <li key={e.id} className="relative pl-8 sm:pl-[9.5rem]">
                    <span
                      aria-hidden
                      className={`absolute left-[0.25rem] top-5 h-3 w-3 rotate-45 border sm:left-[7.25rem] ${
                        e.era === "norse" ? "border-frost bg-obsidian" : "border-gold bg-obsidian"
                      } ${isOpen ? (e.era === "norse" ? "!bg-frost" : "!bg-gold") : ""}`}
                    />
                    <span className="absolute left-0 top-4 hidden w-[6.5rem] text-right font-sans text-[0.7rem] leading-tight text-ash sm:block">{e.gameLabel}</span>
                    <div className={`${e.era === "norse" ? "panel-frost" : "panel"}`}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={`tl-b-${e.id}`}
                        onClick={() => toggle(e.id)}
                        className="flex w-full items-start justify-between gap-4 p-4 text-left sm:p-5"
                      >
                        <span>
                          <span className="block font-display text-xl text-marble">{e.title}</span>
                          <span className="font-sans text-[0.7rem] text-ash sm:hidden">{e.gameLabel}</span>
                        </span>
                        <span className="label mt-1 shrink-0 text-[0.6rem] text-gold">
                          {isOpen ? labels.collapse : labels.expand}
                          <span aria-hidden className={`ml-2 inline-block transition-transform ${isOpen ? "rotate-45" : ""}`}>
                            +
                          </span>
                        </span>
                      </button>
                      <div id={`tl-b-${e.id}`} hidden={!isOpen} className="border-t border-gold/10 px-4 pb-5 pt-4 sm:px-5">
                        <p className="text-marble">{e.what}</p>
                        <dl className="mt-4 grid gap-4 text-[0.94rem] md:grid-cols-2">
                          <div>
                            <dt className="label text-[0.62rem] text-gold">{labels.why}</dt>
                            <dd className="mt-1 text-marble-dim">{e.why}</dd>
                          </div>
                          <div>
                            <dt className="label text-[0.62rem] text-gold">{labels.consequences}</dt>
                            <dd className="mt-1 text-marble-dim">{e.consequences}</dd>
                          </div>
                        </dl>
                        {e.who.length > 0 && (
                          <p className="mt-4 flex flex-wrap items-center gap-1.5">
                            <span className="label mr-1 text-[0.62rem] text-ash">{labels.who}:</span>
                            {e.who.map((w) => (
                              <Link key={w.id} href={`${profileBase}${w.id}/`} className="chip !min-h-7 !px-2 !py-0.5 !text-[0.68rem]">
                                {w.name}
                              </Link>
                            ))}
                          </p>
                        )}
                        <Link href={`${historyBase}#${e.id}`} className="label mt-4 inline-block text-[0.62rem] text-gold hover:text-gold-bright">
                          {labels.openHistory} →
                        </Link>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
