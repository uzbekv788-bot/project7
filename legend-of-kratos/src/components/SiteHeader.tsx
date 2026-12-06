"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { href, type L, type Locale, tr } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { navGroups, type NavKey } from "@/lib/site";
import { Sigil } from "./Sigil";
import { SoundToggle } from "./sound/SoundProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { openSearch } from "./SearchPalette";

const blurbs: Record<NavKey, L> = {
  home: { ru: "Главная", en: "Home" },
  saga: { ru: "Кинематографичный путь от Олимпа до Севера", en: "A cinematic journey from Olympus to the North" },
  history: { ru: "Полная биография по главам и событиям", en: "The full biography, chapter by chapter" },
  timeline: { ru: "Все события в порядке сюжета", en: "Every event in story order" },
  compare: { ru: "Греческая и скандинавская эпохи бок о бок", en: "The Greek and Norse eras side by side" },
  characters: { ru: "Профили богов, титанов, героев и чудовищ", en: "Profiles of gods, titans, heroes and monsters" },
  relationships: { ru: "Интерактивная схема связей", en: "An interactive web of relationships" },
  family: { ru: "Родословная: кровь и брак", en: "The family tree: blood and marriage" },
  battles: { ru: "Архив противников Кратоса", en: "An archive of Kratos's opponents" },
  realms: { ru: "Схемы Девяти миров и их регионы", en: "Schematics of the Nine Realms and their regions" },
  greece: { ru: "Места Греции: игра и миф", en: "Places of Greece: game and myth" },
  weapons: { ru: "Клинки, топор, копьё и щит в 3D", en: "Blades, axe, spear and shield in 3D" },
  gallery: { ru: "Искусство мифов и официальные материалы", en: "Mythological art and official material" },
  secrets: { ru: "Пасхалки, факты и теории — с пометками", en: "Easter eggs, facts and theories, labelled" },
  search: { ru: "Поиск по архиву", en: "Search the archive" },
  sources: { ru: "Источники, авторы и лицензии", en: "Sources, credits and licences" },
};

function isActive(pathname: string, locale: Locale, path: string) {
  const target = href(locale, path);
  return pathname === target || pathname.startsWith(target);
}

export function SiteHeader({ locale }: { locale: Locale }) {
  const d = getDictionary(locale);
  const pathname = usePathname() ?? `/${locale}/`;
  const isHome = pathname === `/${locale}/` || pathname === `/${locale}`;
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const baseId = useId();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menus on navigation (state adjusted during render, not in an effect).
  const [navPath, setNavPath] = useState(pathname);
  if (navPath !== pathname) {
    setNavPath(pathname);
    setOpen(null);
    setDrawer(false);
  }

  // Outside click + Escape for dropdowns.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const btn = document.getElementById(`${baseId}-${open}-btn`);
        setOpen(null);
        btn?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, baseId]);

  // Drawer: lock scroll, focus, Escape, simple focus trap.
  useEffect(() => {
    if (!drawer) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = drawerRef.current?.querySelector<HTMLElement>("a,button");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawer(false);
        menuButton.current?.focus();
      }
      if (e.key === "Tab" && drawerRef.current) {
        const items = drawerRef.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled])");
        if (!items.length) return;
        const a = items[0];
        const z = items[items.length - 1];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [drawer]);

  const hoverOpen = useCallback((key: string) => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    setOpen(key);
  }, []);
  const hoverClose = useCallback(() => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(null), 180);
  }, []);

  const solid = scrolled || !isHome || drawer;

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-500 ${
          solid ? "border-b border-gold/15 bg-obsidian/85 backdrop-blur-md" : "border-b border-transparent bg-transparent"
        }`}
        style={{ height: "var(--header-h)" }}
      >
        <div className="container-wide flex h-full items-center gap-4">
          <Link
            href={href(locale, "/")}
            className="group flex min-h-11 items-center gap-3 pr-2 text-marble"
            aria-label={`${d.siteName} — ${d.nav.home}`}
          >
            <Sigil name="omega" size={30} className="text-gold transition-colors group-hover:text-gold-bright" />
            <span className="font-display text-[1.05rem] leading-none tracking-[0.14em] sm:text-lg">
              {d.siteNameUpper}
            </span>
          </Link>

          <nav ref={navRef} aria-label={locale === "ru" ? "Основная навигация" : "Main navigation"} className="ml-auto hidden lg:block">
            <ul className="flex items-center gap-1">
              {navGroups.map((g) => {
                const active = g.items.some((i) => isActive(pathname, locale, i.path));
                const isOpen = open === g.key;
                return (
                  <li key={g.key} className="relative" onMouseEnter={() => hoverOpen(g.key)} onMouseLeave={hoverClose}>
                    <button
                      id={`${baseId}-${g.key}-btn`}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`${baseId}-${g.key}`}
                      onClick={() => setOpen(isOpen ? null : g.key)}
                      className={`label flex min-h-11 items-center gap-2 px-4 transition-colors ${
                        active ? "text-gold-bright" : "text-marble-dim hover:text-marble"
                      }`}
                    >
                      {d.navGroups[g.key]}
                      <svg viewBox="0 0 10 6" width="9" height="6" aria-hidden className={`transition-transform ${isOpen ? "rotate-180" : ""}`}>
                        <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.4" />
                      </svg>
                    </button>
                    <div
                      id={`${baseId}-${g.key}`}
                      hidden={!isOpen}
                      className="panel absolute left-1/2 top-full z-50 mt-2 w-[22rem] -translate-x-1/2 p-2"
                    >
                      <ul>
                        {g.items.map((i) => {
                          const on = isActive(pathname, locale, i.path);
                          return (
                            <li key={i.key}>
                              <Link
                                href={href(locale, i.path)}
                                aria-current={on ? "page" : undefined}
                                className={`block rounded-sm px-4 py-3 transition-colors hover:bg-gold/10 ${on ? "bg-gold/10" : ""}`}
                              >
                                <span className={`font-display text-lg ${on ? "text-gold-bright" : "text-marble"}`}>{d.nav[i.key]}</span>
                                <span className="mt-0.5 block font-sans text-[0.8rem] leading-snug text-marble-dim">
                                  {tr(blurbs[i.key], locale)}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-1 lg:ml-4">
            <button
              type="button"
              onClick={openSearch}
              aria-label={d.ui.searchOpen}
              aria-keyshortcuts="Control+K"
              className="flex min-h-11 items-center gap-2 rounded-full px-3 text-marble-dim transition-colors hover:text-gold-bright"
            >
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
                <circle cx="11" cy="11" r="6.5" />
                <path d="m16 16 4.5 4.5" strokeLinecap="round" />
              </svg>
              <kbd className="hidden rounded-sm border border-gold/25 px-1.5 py-0.5 font-sans text-[0.65rem] tracking-wider text-ash xl:inline">
                Ctrl K
              </kbd>
            </button>
            <SoundToggle labelOn={d.ui.soundOn} labelOff={d.ui.soundOff} toggleLabel={d.ui.soundToggle} />
            <div className="hidden sm:block">
              <LanguageSwitcher locale={locale} label={d.ui.language} />
            </div>
            <button
              ref={menuButton}
              type="button"
              className="grid h-11 w-11 place-items-center text-marble lg:hidden"
              aria-expanded={drawer}
              aria-controls={`${baseId}-drawer`}
              aria-label={drawer ? d.ui.close : d.ui.openMenu}
              onClick={() => setDrawer((v) => !v)}
            >
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                {drawer ? <path d="M5 5l14 14M19 5 5 19" /> : <path d="M3 7h18M3 12h18M3 17h12" />}
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      <div
        id={`${baseId}-drawer`}
        ref={drawerRef}
        hidden={!drawer}
        role="dialog"
        aria-modal="true"
        aria-label={d.ui.menu}
        className="marble-veins fixed inset-x-0 bottom-0 z-40 overflow-y-auto border-t border-gold/15 lg:hidden"
        style={{ top: "var(--header-h)" }}
      >
        <div className="container-wide py-8">
          <div className="mb-8 flex items-center justify-between gap-4">
            <LanguageSwitcher locale={locale} label={d.ui.language} />
            <Link href={href(locale, "/search")} className="label text-marble-dim hover:text-gold-bright">
              {d.nav.search}
            </Link>
          </div>
          <div className="grid gap-10 sm:grid-cols-2">
            {navGroups.map((g) => (
              <section key={g.key} aria-labelledby={`${baseId}-m-${g.key}`}>
                <h2 id={`${baseId}-m-${g.key}`} className="eyebrow mb-3">
                  {d.navGroups[g.key]}
                </h2>
                <ul className="space-y-1">
                  {g.items.map((i) => {
                    const on = isActive(pathname, locale, i.path);
                    return (
                      <li key={i.key}>
                        <Link
                          href={href(locale, i.path)}
                          aria-current={on ? "page" : undefined}
                          className={`block py-2 font-display text-2xl ${on ? "text-gold-bright" : "text-marble"}`}
                        >
                          {d.nav[i.key]}
                          <span className="block font-sans text-sm text-marble-dim">{tr(blurbs[i.key], locale)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
