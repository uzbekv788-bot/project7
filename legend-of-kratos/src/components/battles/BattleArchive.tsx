"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ImageUnavailable } from "@/components/MediaFigure";
import type { BattleGroup, Outcome, SigilKey } from "@/data/types";
import type { Locale } from "@/lib/i18n";

export type BattleCard = {
  id: string;
  group: BattleGroup;
  name: string;
  title: string;
  sigil: SigilKey;
  image?: { src: string; focus?: string };
  era: "greek" | "norse";
  outcome: Outcome;
  outcomeLabel: string;
  game: string;
  gameYear: number;
  myth: string;
  role: string;
  why: string;
  result: string;
  href: string;
};

const tone: Record<string, string> = {
  killed: "border-blood/60 bg-crimson/25 text-[#f0a39b]",
  defeated: "border-ember/50 bg-ember/10 text-ember",
  fought: "border-gold/40 bg-gold/10 text-gold-bright",
  encountered: "border-marble-dim/30 text-marble-dim",
};

export function BattleArchive({
  items,
  groups,
  labels,
  locale,
}: {
  locale: Locale;
  items: BattleCard[];
  groups: { id: BattleGroup; name: string; blurb: string }[];
  labels: {
    all: string;
    outcome: string;
    outcomes: Record<string, string>;
    opponent: string;
    myth: string;
    role: string;
    why: string;
    result: string;
    profile: string;
    none: string;
    count: string;
  };
}) {
  const [outcome, setOutcome] = useState<Outcome | "all">("all");
  const present = useMemo(() => [...new Set(items.map((i) => i.outcome))], [items]);
  const filtered = items.filter((i) => outcome === "all" || i.outcome === outcome);

  return (
    <div>
      <div className="panel z-20 mb-12 flex flex-col gap-4 p-4 md:sticky md:top-[calc(var(--header-h)+0.5rem)] sm:flex-row sm:items-center sm:p-5">
        <p className="label text-ash">{labels.outcome}</p>
        <div role="group" aria-label={labels.outcome} className="flex flex-wrap gap-2">
          <button type="button" className="chip" aria-pressed={outcome === "all"} onClick={() => setOutcome("all")}>
            {labels.all} <span className="opacity-60">{items.length}</span>
          </button>
          {(["killed", "defeated", "fought", "encountered"] as Outcome[])
            .filter((o) => present.includes(o))
            .map((o) => (
              <button key={o} type="button" className="chip" aria-pressed={outcome === o} onClick={() => setOutcome(outcome === o ? "all" : o)}>
                {labels.outcomes[o]} <span className="opacity-60">{items.filter((i) => i.outcome === o).length}</span>
              </button>
            ))}
        </div>
        <nav aria-label="groups" className="flex flex-wrap gap-x-4 gap-y-1 sm:ml-auto">
          {groups.map((g) => (
            <a key={g.id} href={`#${g.id}`} className="font-sans text-xs text-marble-dim hover:text-gold-bright">
              {g.name}
            </a>
          ))}
        </nav>
      </div>

      {groups.map((g) => {
        const list = filtered.filter((i) => i.group === g.id);
        return (
          <section key={g.id} id={g.id} aria-labelledby={`${g.id}-t`} className="mb-20 scroll-mt-40">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-gold/15 pb-4">
              <div>
                <h2 id={`${g.id}-t`} className="font-display text-4xl text-marble">
                  {g.name}
                </h2>
                <p className="mt-1 text-marble-dim">{g.blurb}</p>
              </div>
              <p className="font-sans text-sm text-ash">
                {labels.count}: <span className="text-gold">{list.length}</span>
              </p>
            </div>
            {list.length === 0 ? (
              <p className="font-sans text-sm text-ash">{labels.none}</p>
            ) : (
              <ul className="grid gap-5 lg:grid-cols-2">
                {list.map((b) => (
                  <li key={b.id}>
                    <article className={`h-full p-6 ${b.era === "norse" ? "panel-frost" : "panel"}`} aria-labelledby={`b-${b.id}`}>
                      <div className="flex items-start gap-5">
                        <div className={`relative h-28 w-24 shrink-0 overflow-hidden border bg-obsidian/60 ${b.era === "norse" ? "border-frost/25" : "border-gold/25"}`}>
                          {b.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={b.image.src} alt={b.name} loading="lazy" decoding="async" className="h-full w-full object-cover" style={{ objectPosition: b.image.focus }} />
                          ) : (
                            <ImageUnavailable locale={locale} compact className="!p-1 [&_p]:!text-[0.5rem]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="label text-[0.62rem] text-ash">{labels.opponent}</p>
                          <h3 id={`b-${b.id}`} className="font-display text-2xl leading-tight text-marble">
                            {b.name}
                          </h3>
                          <p className="font-sans text-[0.8rem] text-marble-dim">{b.title}</p>
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className={`inline-flex border px-2 py-0.5 font-sans text-[0.68rem] font-bold uppercase tracking-[0.12em] ${tone[b.outcome]}`}>
                              {b.outcomeLabel}
                            </span>
                            <span className="border border-gold/25 px-2 py-0.5 font-sans text-[0.68rem] text-gold">
                              {b.game} <span className="opacity-60">{b.gameYear}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                      <dl className="mt-5 grid gap-4 text-[0.92rem] sm:grid-cols-2">
                        {b.myth && (
                          <div>
                            <dt className="label text-[0.62rem] text-gold">{labels.myth}</dt>
                            <dd className="mt-1 text-marble-dim">{b.myth}</dd>
                          </div>
                        )}
                        <div>
                          <dt className="label text-[0.62rem] text-gold">{labels.role}</dt>
                          <dd className="mt-1 text-marble-dim">{b.role}</dd>
                        </div>
                        <div>
                          <dt className="label text-[0.62rem] text-gold">{labels.why}</dt>
                          <dd className="mt-1 text-marble-dim">{b.why}</dd>
                        </div>
                        <div>
                          <dt className="label text-[0.62rem] text-gold">{labels.result}</dt>
                          <dd className="mt-1 text-marble-dim">{b.result}</dd>
                        </div>
                      </dl>
                      <Link href={b.href} className="label mt-5 inline-block text-[0.66rem] text-gold hover:text-gold-bright">
                        {labels.profile} →
                      </Link>
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
