"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { loadIndex } from "@/components/SearchPalette";
import { setSearchParams, useSearchParam } from "@/lib/client-hooks";
import type { Locale } from "@/lib/i18n";
import { kindLabel, searchEntries, type SearchEntry, type SearchKind } from "@/lib/search";

const kinds: SearchKind[] = ["character", "event", "place", "realm", "location", "weapon", "secret", "game", "page"];

export function SearchPage({ locale, labels }: { locale: Locale; labels: { placeholder: string; all: string; none: string; hint: string; results: string; loading: string; error: string; examples: string } }) {
  const [index, setIndex] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const q = useSearchParam("q") ?? "";
  const setQ = (v: string) => setSearchParams({ q: v.trim() ? v : null });
  const [kind, setKind] = useState<SearchKind | "all">("all");

  useEffect(() => {
    loadIndex(locale)
      .then(setIndex)
      .catch(() => setFailed(true));
  }, [locale]);


  const all = useMemo(() => (index ? searchEntries(index, q, 400) : []), [index, q]);
  const results = all.filter((r) => kind === "all" || r.k === kind);
  const counts = useMemo(() => {
    const c: Partial<Record<SearchKind, number>> = {};
    for (const r of all) c[r.k] = (c[r.k] ?? 0) + 1;
    return c;
  }, [all]);
  const examples = locale === "ru" ? ["Афина", "Клинки Хаоса", "Мидгард", "Рагнарёк", "Атрей", "Пандора"] : ["Athena", "Blades of Chaos", "Midgard", "Ragnarök", "Atreus", "Pandora"];

  return (
    <div>
      <div className="relative">
        <svg viewBox="0 0 24 24" width="22" height="22" className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-gold" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={labels.placeholder}
          aria-label={labels.placeholder}
          autoFocus
          className="h-16 w-full border border-gold/30 bg-basalt pl-14 pr-5 font-serif text-xl text-marble placeholder:text-ash focus:border-gold-bright focus:outline-none"
        />
      </div>

      {q.trim() && all.length > 0 && (
        <div role="group" aria-label={labels.results} className="mt-6 flex flex-wrap gap-2">
          <button type="button" className="chip" aria-pressed={kind === "all"} onClick={() => setKind("all")}>
            {labels.all} <span className="opacity-60">{all.length}</span>
          </button>
          {kinds
            .filter((k) => counts[k])
            .map((k) => (
              <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(kind === k ? "all" : k)}>
                {kindLabel[k][locale]} <span className="opacity-60">{counts[k]}</span>
              </button>
            ))}
        </div>
      )}

      <div className="mt-8" aria-live="polite">
        {failed ? (
          <p className="text-ember">{labels.error}</p>
        ) : !index ? (
          <p className="font-sans text-sm text-ash">{labels.loading}</p>
        ) : !q.trim() ? (
          <div>
            <p className="font-sans text-sm text-marble-dim">{labels.hint}</p>
            <p className="label mt-6 text-[0.62rem] text-ash">{labels.examples}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {examples.map((e) => (
                <button key={e} type="button" className="chip" onClick={() => setQ(e)}>
                  {e}
                </button>
              ))}
            </div>
          </div>
        ) : results.length === 0 ? (
          <p className="text-marble-dim">{labels.none}</p>
        ) : (
          <>
            <p className="mb-4 font-sans text-xs text-ash">
              {labels.results}: {results.length}
            </p>
            <ul className="divide-y divide-gold/10 border-y border-gold/10">
              {results.map((r) => (
                <li key={`${r.k}-${r.h}`}>
                  <Link href={r.h} className="group flex items-baseline gap-4 py-4 hover:bg-gold/[0.04] sm:px-3">
                    <span className="label w-28 shrink-0 text-[0.6rem] text-gold">{kindLabel[r.k][locale]}</span>
                    <span className="min-w-0">
                      <span className="block font-display text-xl text-marble group-hover:text-gold-bright">{r.t}</span>
                      {r.s && <span className="mt-0.5 block text-sm text-marble-dim">{r.s}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
