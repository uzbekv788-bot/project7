"use client";

import Link from "next/link";
import { useRef } from "react";
import { setSearchParams, useSearchParam } from "@/lib/client-hooks";
import type { Locale } from "@/lib/i18n";
import { type CollectibleInfo, type MapLabels, type MapLoc, RealmMap, type RealmInfo } from "./RealmMap";
import { type RealmCard, RealmSelect, type RealmSelectLabels } from "./RealmSelect";

export type AtlasEntry = { realm: RealmInfo; locs: MapLoc[]; href: string };

/**
 * The Nine Realms atlas: pick a realm on the World Tree or in the tab row, and
 * its interactive map (zoom, pan, regions, routes) opens right below.
 */
export function RealmAtlas({
  cards,
  entries,
  collectibles,
  selectLabels,
  mapLabels,
  labels,
  locale,
  basePath,
}: {
  cards: RealmCard[];
  entries: AtlasEntry[];
  collectibles: CollectibleInfo[];
  selectLabels: RealmSelectLabels;
  mapLabels: MapLabels;
  labels: { atlas: string; atlasLede: string; openPage: string; realms: string };
  locale: Locale;
  basePath: { history: string; characters: string };
}) {
  const param = useSearchParam("realm");
  const current = entries.find((e) => e.realm.id === param) ?? entries.find((e) => e.realm.id === "midgard") ?? entries[0];
  const atlasRef = useRef<HTMLElement>(null);
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});

  const select = (id: string, scroll = false) => {
    setSearchParams({ realm: id, loc: null });
    if (scroll) requestAnimationFrame(() => atlasRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const n = entries.length;
    const to = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    const id = entries[to].realm.id;
    select(id);
    tabs.current[id]?.focus();
  };

  return (
    <>
      <RealmSelect realms={cards} labels={selectLabels} selected={current.realm.id} onSelect={(id) => select(id, true)} />

      <section ref={atlasRef} id="atlas" aria-labelledby="atlas-t" className="mt-20 scroll-mt-[calc(var(--header-h)+1rem)]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow !text-frost">{labels.atlas}</p>
            <h2 id="atlas-t" className="mt-2 font-display text-[clamp(2.2rem,4.5vw,3.4rem)] leading-none text-marble">
              {current.realm.name}
              <span className="ml-3 align-middle font-sans text-sm tracking-normal text-ash">{current.realm.norse}</span>
            </h2>
            <p className="mt-3 max-w-2xl font-sans text-sm text-marble-dim">{labels.atlasLede}</p>
          </div>
          <Link href={current.href} className="btn btn-ghost">
            {labels.openPage} →
          </Link>
        </div>

        <div role="tablist" aria-label={labels.realms} className="mb-6 flex gap-1.5 overflow-x-auto pb-2 [scrollbar-width:thin]">
          {entries.map((e, i) => {
            const on = e.realm.id === current.realm.id;
            return (
              <button
                key={e.realm.id}
                ref={(el) => {
                  tabs.current[e.realm.id] = el;
                }}
                type="button"
                role="tab"
                id={`atlas-tab-${e.realm.id}`}
                aria-selected={on}
                aria-controls="atlas-panel"
                tabIndex={on ? 0 : -1}
                onClick={() => select(e.realm.id)}
                onKeyDown={(ev) => onTabKey(ev, i)}
                className="relative shrink-0 border px-4 py-2.5 font-display text-lg leading-none transition-colors"
                style={{
                  borderColor: on ? e.realm.tone.glow : "rgba(156,195,213,.18)",
                  background: on ? `linear-gradient(180deg, ${e.realm.tone.glow}26, ${e.realm.tone.base})` : "rgba(10,16,20,.6)",
                  color: on ? "#f4efe4" : "#b9b2a6",
                }}
              >
                {e.realm.name}
              </button>
            );
          })}
        </div>

        <div id="atlas-panel" role="tabpanel" aria-labelledby={`atlas-tab-${current.realm.id}`}>
          <RealmMap
            key={current.realm.id}
            realm={current.realm}
            locs={current.locs}
            collectibles={collectibles}
            labels={mapLabels}
            locale={locale}
            basePath={basePath}
          />
        </div>
      </section>
    </>
  );
}
