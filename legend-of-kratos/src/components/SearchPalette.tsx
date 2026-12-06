"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { kindLabel, searchEntries, type SearchEntry } from "@/lib/search";

const OPEN_EVENT = "lok:open-search";
export function openSearch() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

const cache: Partial<Record<Locale, Promise<SearchEntry[]>>> = {};
export function loadIndex(locale: Locale): Promise<SearchEntry[]> {
  cache[locale] ??= fetch(`/${locale}/search.json`)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<SearchEntry[]>;
    })
    .catch((e) => {
      delete cache[locale];
      throw e;
    });
  return cache[locale]!;
}

/** Ctrl/⌘ + K command palette. The index is fetched lazily the first time it opens. */
export function SearchPalette({ locale }: { locale: Locale }) {
  const d = getDictionary(locale);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [index, setIndex] = useState<SearchEntry[] | null>(null);
  const [error, setError] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const listId = useId();

  const show = useCallback(() => {
    restore.current = document.activeElement as HTMLElement | null;
    setOpen(true);
  }, []);
  const hide = useCallback(() => {
    setOpen(false);
    setQ("");
    setActive(0);
    restore.current?.focus?.();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) hide();
        else show();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, show);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, show);
    };
  }, [open, show, hide]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => input.current?.focus());
    if (!index) {
      loadIndex(locale)
        .then((i) => {
          setIndex(i);
          setError(false);
        })
        .catch(() => setError(true));
    }
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, index, locale]);

  const results = useMemo(() => (index ? searchEntries(index, q, 30) : []), [index, q]);

  const go = (e: SearchEntry) => {
    hide();
    router.push(e.h);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh]" role="presentation">
      <button type="button" aria-label={d.ui.close} tabIndex={-1} className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={hide} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={d.nav.search}
        className="panel relative w-full max-w-2xl"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            hide();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && results[active]) {
            e.preventDefault();
            go(results[active]);
          } else if (e.key === "Tab") {
            e.preventDefault();
            input.current?.focus();
          }
        }}
      >
        <div className="flex items-center gap-3 border-b border-gold/15 px-5">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" className="shrink-0 text-gold" aria-hidden>
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4.5 4.5" strokeLinecap="round" />
          </svg>
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            placeholder={d.ui.searchPlaceholder}
            aria-label={d.ui.searchPlaceholder}
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
            className="h-16 w-full bg-transparent font-serif text-lg text-marble placeholder:text-ash focus:outline-none"
          />
          <kbd className="hidden rounded-sm border border-gold/25 px-1.5 py-0.5 font-sans text-[0.65rem] text-ash sm:block">Esc</kbd>
        </div>
        <div className="max-h-[56vh] overflow-y-auto p-2">
          {error && <p className="px-4 py-6 font-sans text-sm text-blood">{locale === "ru" ? "Не удалось загрузить индекс поиска." : "Could not load the search index."}</p>}
          {!error && !index && <p className="px-4 py-6 font-sans text-sm text-marble-dim">{d.ui.loading}</p>}
          {index && !q && <p className="px-4 py-6 font-sans text-sm text-marble-dim">{d.ui.searchHint}</p>}
          {index && q && results.length === 0 && <p className="px-4 py-6 font-sans text-sm text-marble-dim">{d.ui.noResults}</p>}
          {results.length > 0 && (
            <ul id={listId} role="listbox" aria-label={d.ui.results}>
              {results.map((r, i) => (
                <li
                  key={`${r.k}-${r.h}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(r)}
                  className={`flex cursor-pointer items-baseline justify-between gap-4 rounded-sm px-4 py-3 ${i === active ? "bg-gold/12" : ""}`}
                >
                  <span className="min-w-0">
                    <span className={`block truncate font-display text-lg ${i === active ? "text-gold-bright" : "text-marble"}`}>{r.t}</span>
                    {r.s && <span className="block truncate font-sans text-[0.8rem] text-marble-dim">{r.s}</span>}
                  </span>
                  <span className="label shrink-0 text-[0.62rem] text-ash">{kindLabel[r.k][locale]}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
