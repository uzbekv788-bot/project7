"use client";

import Link from "next/link";
import { useState } from "react";
import { MediaFigure } from "@/components/MediaFigure";
import type { MediaItem } from "@/data/types";
import type { Locale } from "@/lib/i18n";

type Nature = "real" | "myth" | "game";
export type PlaceView = {
  id: string;
  name: string;
  nature: Nature;
  group: string;
  games: string[];
  inGame: string;
  outside: string;
  events: { id: string; title: string }[];
  characters: { id: string; name: string }[];
  image?: MediaItem;
};

const natureTone: Record<Nature, string> = {
  real: "border-rune/50 text-rune",
  myth: "border-gold/50 text-gold-bright",
  game: "border-ember/50 text-ember",
};

export function GreekAtlas({
  places,
  groups,
  labels,
  locale,
  historyBase,
  profileBase,
}: {
  places: PlaceView[];
  groups: { id: string; name: string }[];
  labels: { all: string; nature: Record<Nature, string>; natureHelp: Record<Nature, string>; inGame: string; outside: string; story: string; characters: string; games: string; filter: string; none: string };
  locale: Locale;
  historyBase: string;
  profileBase: string;
}) {
  const [nature, setNature] = useState<Nature | "all">("all");
  const shown = places.filter((p) => nature === "all" || p.nature === nature);

  return (
    <div>
      <div className="panel z-20 mb-12 flex flex-col gap-3 p-4 md:sticky md:top-[calc(var(--header-h)+0.5rem)] md:flex-row md:items-center">
        <span className="label text-[0.66rem] text-ash">{labels.filter}</span>
        <div role="group" aria-label={labels.filter} className="flex flex-wrap gap-2">
          <button type="button" className="chip" aria-pressed={nature === "all"} onClick={() => setNature("all")}>
            {labels.all} <span className="opacity-60">{places.length}</span>
          </button>
          {(["real", "myth", "game"] as Nature[]).map((n) => (
            <button key={n} type="button" className="chip" aria-pressed={nature === n} onClick={() => setNature(nature === n ? "all" : n)} title={labels.natureHelp[n]}>
              {labels.nature[n]} <span className="opacity-60">{places.filter((p) => p.nature === n).length}</span>
            </button>
          ))}
        </div>
        <nav aria-label="groups" className="flex flex-wrap gap-x-4 gap-y-1 md:ml-auto">
          {groups.map((g) => (
            <a key={g.id} href={`#g-${g.id}`} className="font-sans text-xs text-marble-dim hover:text-gold-bright">
              {g.name}
            </a>
          ))}
        </nav>
      </div>

      {groups.map((g) => {
        const list = shown.filter((p) => p.group === g.id);
        if (!list.length) return null;
        return (
          <section key={g.id} id={`g-${g.id}`} aria-labelledby={`g-${g.id}-t`} className="mb-20 scroll-mt-36">
            <h2 id={`g-${g.id}-t`} className="mb-8 border-b border-gold/15 pb-3 font-display text-4xl text-marble">
              {g.name}
            </h2>
            <div className="space-y-8">
              {list.map((p) => (
                <article key={p.id} id={p.id} aria-labelledby={`${p.id}-t`} className="panel scroll-mt-36 overflow-hidden">
                  <div className={`grid ${p.image ? "lg:grid-cols-[1fr_20rem]" : ""}`}>
                    <div className="p-6 sm:p-8">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 id={`${p.id}-t`} className="font-display text-3xl text-marble">
                          {p.name}
                        </h3>
                        <span className={`border px-2 py-0.5 font-sans text-[0.66rem] font-bold uppercase tracking-[0.12em] ${natureTone[p.nature]}`} title={labels.natureHelp[p.nature]}>
                          {labels.nature[p.nature]}
                        </span>
                      </div>
                      <p className="mt-2 font-sans text-[0.72rem] text-gold">{p.games.join(" · ")}</p>
                      <div className="mt-6 grid gap-6 md:grid-cols-2">
                        <div>
                          <p className="label text-[0.64rem] text-gold">{labels.inGame}</p>
                          <p className="mt-2 text-[0.97rem] text-marble">{p.inGame}</p>
                        </div>
                        <div className="md:border-l md:border-gold/10 md:pl-6">
                          <p className="label text-[0.64rem] text-parchment">{labels.outside}</p>
                          <p className="mt-2 text-[0.97rem] text-marble-dim">{p.outside}</p>
                        </div>
                      </div>
                      {(p.events.length > 0 || p.characters.length > 0) && (
                        <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4 border-t border-gold/10 pt-5">
                          {p.events.length > 0 && (
                            <div>
                              <p className="label mb-2 text-[0.62rem] text-ash">{labels.story}</p>
                              <ul className="flex flex-wrap gap-1.5">
                                {p.events.map((e) => (
                                  <li key={e.id}>
                                    <Link href={`${historyBase}#${e.id}`} className="chip !min-h-8 !px-2.5 !py-1 !text-[0.7rem]">
                                      {e.title}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {p.characters.length > 0 && (
                            <div>
                              <p className="label mb-2 text-[0.62rem] text-ash">{labels.characters}</p>
                              <ul className="flex flex-wrap gap-1.5">
                                {p.characters.map((c) => (
                                  <li key={c.id}>
                                    <Link href={`${profileBase}${c.id}/`} className="chip !min-h-8 !px-2.5 !py-1 !text-[0.7rem]">
                                      {c.name}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    {p.image && (
                      <div className="border-t border-gold/10 bg-basalt/60 p-5 lg:border-l lg:border-t-0">
                        <MediaFigure item={p.image} locale={locale} small aspect="aspect-[4/3]" />
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
      {shown.length === 0 && <p className="text-marble-dim">{labels.none}</p>}
    </div>
  );
}
