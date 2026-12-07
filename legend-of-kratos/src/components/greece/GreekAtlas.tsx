"use client";

import Link from "next/link";
import { ImageUnavailable, MediaFigure } from "@/components/MediaFigure";
import type { MediaItem } from "@/data/types";
import type { Locale } from "@/lib/i18n";

export type PlaceView = {
  id: string;
  name: string;
  group: string;
  games: string[];
  inGame: string;
  myth?: string;
  events: { id: string; title: string }[];
  characters: { id: string; name: string }[];
  images: MediaItem[];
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
  labels: { inGame: string; myth: string; story: string; characters: string; sections: string };
  locale: Locale;
  historyBase: string;
  profileBase: string;
}) {
  const shown = places;

  return (
    <div>
      <div className="panel z-20 mb-12 flex flex-col gap-3 p-4 md:sticky md:top-[calc(var(--header-h)+0.5rem)] md:flex-row md:items-center">
        <span className="label text-[0.66rem] text-ash">{labels.sections}</span>
        <nav aria-label={labels.sections} className="flex flex-wrap gap-2">
          {groups.map((g) => (
            <a key={g.id} href={`#g-${g.id}`} className="chip">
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
                  <div className="grid lg:grid-cols-[1fr_22rem]">
                    <div className="p-6 sm:p-8">
                      <h3 id={`${p.id}-t`} className="font-display text-3xl text-marble">
                        {p.name}
                      </h3>
                      <p className="mt-2 font-sans text-[0.72rem] text-gold">{p.games.join(" · ")}</p>
                      <div className={`mt-6 grid gap-6 ${p.myth ? "md:grid-cols-2" : ""}`}>
                        <div>
                          <p className="label text-[0.64rem] text-gold">{labels.inGame}</p>
                          <p className="mt-2 text-[0.97rem] text-marble">{p.inGame}</p>
                        </div>
                        {p.myth && (
                          <div className="md:border-l md:border-gold/10 md:pl-6">
                            <p className="label text-[0.64rem] text-parchment">{labels.myth}</p>
                            <p className="mt-2 text-[0.97rem] text-marble-dim">{p.myth}</p>
                          </div>
                        )}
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
                    <div className="border-t border-gold/10 bg-basalt/60 p-5 lg:border-l lg:border-t-0">
                      {p.images.length > 0 ? (
                        <div className="space-y-5">
                          {p.images.slice(0, 2).map((m) => (
                            <MediaFigure key={m.id} item={m} locale={locale} small aspect="aspect-[4/3]" />
                          ))}
                        </div>
                      ) : (
                        <div className="aspect-[4/3] border border-gold/10 bg-obsidian/40">
                          <ImageUnavailable locale={locale} compact />
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
