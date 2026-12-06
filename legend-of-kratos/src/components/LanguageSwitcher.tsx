"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { locales, type Locale, switchLocalePath } from "@/lib/i18n";

export const LOCALE_KEY = "lok-locale";

/**
 * RU / EN switch. Keeps the current route, query and hash, and remembers the
 * choice so the root URL opens the same language next time.
 */
export function LanguageSwitcher({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname() ?? `/${locale}/`;
  const [suffix, setSuffix] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(LOCALE_KEY, locale);
    } catch {}
    const update = () => setSuffix(window.location.search + window.location.hash);
    update();
    window.addEventListener("hashchange", update);
    window.addEventListener("lok:urlchange", update);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("lok:urlchange", update);
    };
  }, [locale, pathname]);

  return (
    <div role="group" aria-label={label} className="flex items-center rounded-full border border-gold/25 p-0.5">
      {locales.map((l) => {
        const on = l === locale;
        return (
          <Link
            key={l}
            href={switchLocalePath(pathname, l) + suffix}
            hrefLang={l}
            lang={l}
            aria-current={on ? "true" : undefined}
            onClick={() => {
              try {
                localStorage.setItem(LOCALE_KEY, l);
              } catch {}
            }}
            className={`grid h-9 min-w-11 place-items-center rounded-full px-2 font-sans text-[0.72rem] font-bold tracking-[0.16em] transition-colors ${
              on ? "bg-gold text-obsidian" : "text-marble-dim hover:text-marble"
            }`}
          >
            {l.toUpperCase()}
          </Link>
        );
      })}
    </div>
  );
}
