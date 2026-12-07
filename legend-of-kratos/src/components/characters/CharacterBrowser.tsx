"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Medallion } from "@/components/Sigil";
import { CharacterEmblem } from "./CharacterEmblem";
import type { SigilKey } from "@/data/types";
import { normalize } from "@/lib/search";

export type CharacterCard = {
  id: string;
  name: string;
  alt: string;
  title: string;
  era: "greek" | "norse";
  category: string;
  categoryLabel: string;
  major: boolean;
  sigil: SigilKey;
  outcome?: string;
  games: number;
  href: string;
  /** Small portrait image, if an official one exists. */
  portrait?: { src: string; focus?: string };
};

type Labels = {
  locale: "ru" | "en";
  all: string;
  greek: string;
  norse: string;
  major: string;
  minor: string;
  search: string;
  results: string;
  none: string;
  reset: string;
  era: string;
  type: string;
  profile: string;
  games: string;
};

export function CharacterBrowser({ items, labels }: { items: CharacterCard[]; labels: Labels }) {
  const [era, setEra] = useState<"all" | "greek" | "norse">("all");
  const [rank, setRank] = useState<"all" | "major" | "minor">("all");
  const [cat, setCat] = useState<string>("all");
  const [q, setQ] = useState("");

  const cats = useMemo(() => {
    const m = new Map<string, string>();
    items.filter((i) => era === "all" || i.era === era).forEach((i) => m.set(i.category, i.categoryLabel));
    return [...m.entries()];
  }, [items, era]);

  const list = useMemo(() => {
    const nq = normalize(q.trim());
    return items.filter(
      (i) =>
        (era === "all" || i.era === era) &&
        (rank === "all" || (rank === "major") === i.major) &&
        (cat === "all" || i.category === cat) &&
        (!nq || normalize(`${i.name} ${i.alt} ${i.title}`).includes(nq)),
    );
  }, [items, era, rank, cat, q]);

  const reset = () => {
    setEra("all");
    setRank("all");
    setCat("all");
    setQ("");
  };

  return (
    <div>
      <div className="panel z-20 mb-10 space-y-4 p-4 sm:p-5 md:sticky md:top-[calc(var(--header-h)+0.5rem)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <label className="relative flex-1">
            <span className="sr-only">{labels.search}</span>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={labels.search}
              className="h-11 w-full border border-gold/20 bg-obsidian/60 px-4 font-sans text-sm text-marble placeholder:text-ash focus:border-gold/60 focus:outline-none"
            />
          </label>
          <div role="group" aria-label={labels.era} className="flex flex-wrap gap-2">
            {(["all", "greek", "norse"] as const).map((v) => (
              <button key={v} type="button" className="chip" aria-pressed={era === v} onClick={() => { setEra(v); setCat("all"); }}>
                {labels[v]}
              </button>
            ))}
          </div>
          <div role="group" aria-label={labels.type} className="flex flex-wrap gap-2">
            {(["major", "minor"] as const).map((v) => (
              <button key={v} type="button" className="chip" aria-pressed={rank === v} onClick={() => setRank(rank === v ? "all" : v)}>
                {labels[v]}
              </button>
            ))}
          </div>
        </div>
        <div role="group" aria-label={labels.type} className="flex flex-wrap gap-2">
          <button type="button" className="chip" aria-pressed={cat === "all"} onClick={() => setCat("all")}>
            {labels.all}
          </button>
          {cats.map(([id, label]) => (
            <button key={id} type="button" className="chip" aria-pressed={cat === id} onClick={() => setCat(cat === id ? "all" : id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-6 font-sans text-sm text-marble-dim" aria-live="polite">
        {labels.results}: <span className="text-gold">{list.length}</span>
      </p>

      {list.length === 0 ? (
        <div className="panel p-10 text-center">
          <p className="text-marble-dim">{labels.none}</p>
          <button type="button" onClick={reset} className="btn btn-ghost mt-6">
            {labels.reset}
          </button>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((c) => (
            <li key={c.id}>
              <Link
                href={c.href}
                className={`lift group flex h-full flex-col items-center overflow-hidden pb-6 text-center ${c.era === "norse" ? "panel-frost" : "panel"}`}
                aria-label={`${c.name} — ${labels.profile}`}
              >
                <span className="relative block aspect-[4/5] w-full overflow-hidden border-b border-gold/10 bg-basalt">
                  {c.portrait ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={c.portrait.src}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      style={{ objectPosition: c.portrait.focus }}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <CharacterEmblem sigil={c.sigil} era={c.era} name={c.name} className="transition duration-700 group-hover:scale-[1.04]" />
                  )}
                  <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-obsidian/90 to-transparent" />
                  {c.portrait && (
                    <span className="absolute bottom-3 left-1/2 -translate-x-1/2">
                      <Medallion name={c.sigil} size={c.major ? 52 : 44} tone={c.era === "norse" ? "frost" : "gold"} />
                    </span>
                  )}
                </span>
                <span className="mt-4 px-5 font-display text-2xl leading-tight text-marble group-hover:text-gold-bright">{c.name}</span>
                <span className="mt-1 px-5 font-sans text-[0.8rem] text-marble-dim">{c.title}</span>
                <span className="mt-auto flex flex-wrap justify-center gap-2 px-5 pt-5">
                  <span className={`label text-[0.62rem] ${c.era === "norse" ? "text-frost" : "text-gold"}`}>{c.categoryLabel}</span>
                  {c.outcome && <span className="label text-[0.62rem] text-ash">· {c.outcome}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
