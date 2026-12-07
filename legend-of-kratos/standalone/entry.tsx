/**
 * Entry of the single-file build: the same pages and components as the site,
 * rendered on the client with an in-page router instead of Next.js.
 */
import { Fragment, type ReactNode, useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import type { Metadata } from "next";
import Link from "next/link";

import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { BackToTop } from "@/components/BackToTop";
import { SoundProvider } from "@/components/sound/SoundProvider";
import { SearchPalette } from "@/components/SearchPalette";
import { LOCALE_KEY } from "@/components/LanguageSwitcher";
import { getDictionary } from "@/lib/dictionary";
import { isLocale, type Locale } from "@/lib/i18n";
import { buildSearchIndex } from "@/lib/search-index";

import * as home from "@/app/[locale]/page";
import * as battles from "@/app/[locale]/battles/page";
import * as characters from "@/app/[locale]/characters/page";
import * as character from "@/app/[locale]/characters/[id]/page";
import * as compare from "@/app/[locale]/compare/page";
import * as family from "@/app/[locale]/family/page";
import * as gallery from "@/app/[locale]/gallery/page";
import * as greece from "@/app/[locale]/greece/page";
import * as history from "@/app/[locale]/history/page";
import * as realms from "@/app/[locale]/realms/page";
import * as realm from "@/app/[locale]/realms/[realm]/page";
import * as relationships from "@/app/[locale]/relationships/page";
import * as saga from "@/app/[locale]/saga/page";
import * as search from "@/app/[locale]/search/page";
import * as secrets from "@/app/[locale]/secrets/page";
import * as sources from "@/app/[locale]/sources/page";
import * as timeline from "@/app/[locale]/timeline/page";
import * as weapons from "@/app/[locale]/weapons/page";

import { NOT_FOUND } from "./shims/next-navigation";
import { flushScroll, getLoc, interceptLinks, locFromHash, parse, setPrepare, start, subscribe } from "./router";

type Params = Record<string, string>;
type PageModule = {
  default: (props: { params: Promise<Params> }) => ReactNode | Promise<ReactNode>;
  generateMetadata?: (props: { params: Promise<Params> }) => Metadata | Promise<Metadata>;
};

const sections: Record<string, PageModule> = {
  battles,
  characters,
  compare,
  family,
  gallery,
  greece,
  history,
  realms,
  relationships,
  saga,
  search,
  secrets,
  sources,
  timeline,
  weapons,
} as unknown as Record<string, PageModule>;

function storedLocale(): Locale {
  try {
    const v = localStorage.getItem(LOCALE_KEY);
    if (isLocale(v)) return v;
  } catch {}
  return "ru";
}

function match(path: string): { mod: PageModule; params: Params } | null {
  const [locale, ...rest] = path.split("/").filter(Boolean);
  if (!isLocale(locale)) return null;
  if (rest.length === 0) return { mod: home as unknown as PageModule, params: { locale } };
  if (rest.length === 1 && Object.hasOwn(sections, rest[0])) return { mod: sections[rest[0]], params: { locale } };
  if (rest.length === 2 && rest[0] === "characters") return { mod: character as unknown as PageModule, params: { locale, id: rest[1] } };
  if (rest.length === 2 && rest[0] === "realms") return { mod: realm as unknown as PageModule, params: { locale, realm: rest[1] } };
  return null;
}

type Resolved = { locale: Locale; title: string; element: ReactNode };
const resolved = new Map<string, Resolved>();

function NotFoundView({ locale }: { locale: Locale }) {
  const d = getDictionary(locale);
  return (
    <section className="grain vignette relative grid min-h-[80dvh] place-items-center overflow-hidden px-6 pt-24 text-center">
      <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(50% 50% at 50% 45%, rgba(156,195,213,.12), transparent 70%)" }} />
      <div className="relative z-[2]">
        <p className="eyebrow">404</p>
        <h1 className="mt-4 font-display text-5xl sm:text-7xl">{d.ui.notFound}</h1>
        <p className="mt-4 text-lg text-marble-dim">{d.ui.notFoundBody}</p>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link href={`/${locale}/`} className="btn btn-primary">
            {locale === "ru" ? "На главную" : "Go home"}
          </Link>
        </div>
      </div>
    </section>
  );
}

function titleFor(locale: Locale, meta: Metadata | undefined): string {
  const d = getDictionary(locale);
  const t = meta?.title;
  if (typeof t === "string" && t) return `${t} · ${d.siteName}`;
  if (t && typeof t === "object" && "absolute" in t && t.absolute) return t.absolute;
  return `${d.siteName} — ${d.tagline}`;
}

async function resolve(path: string): Promise<string> {
  if (path === "/") path = `/${storedLocale()}/`;
  if (resolved.has(path)) return path;
  const first = path.split("/").filter(Boolean)[0];
  const locale: Locale = isLocale(first) ? first : storedLocale();
  const m = match(path);
  let r: Resolved;
  if (!m) r = { locale, title: `404 · ${getDictionary(locale).siteName}`, element: <NotFoundView locale={locale} /> };
  else {
    const params = () => Promise.resolve(m.params);
    try {
      const element = await m.mod.default({ params: params() });
      const meta = m.mod.generateMetadata ? await m.mod.generateMetadata({ params: params() }) : undefined;
      r = { locale, title: titleFor(locale, meta), element };
    } catch (e) {
      if ((e as { digest?: string })?.digest !== NOT_FOUND) console.error(e);
      r = { locale, title: `404 · ${getDictionary(locale).siteName}`, element: <NotFoundView locale={locale} /> };
    }
  }
  resolved.set(path, r);
  return path;
}

function Shell({ locale, children }: { locale: Locale; children: ReactNode }) {
  const d = getDictionary(locale);
  return (
    <>
      <a
        href="#main"
        className="fixed left-3 top-3 z-[100] -translate-y-24 rounded-sm bg-gold px-4 py-2 font-sans text-sm font-semibold text-obsidian focus:translate-y-0"
      >
        {locale === "ru" ? "Перейти к содержанию" : "Skip to content"}
      </a>
      <SoundProvider>
        <SiteHeader locale={locale} />
        <main id="main" tabIndex={-1} className="relative outline-none">
          {children}
        </main>
        <SiteFooter locale={locale} />
        <BackToTop label={d.ui.backToTop} />
        <SearchPalette locale={locale} />
      </SoundProvider>
    </>
  );
}

function App() {
  const path = useSyncExternalStore(subscribe, () => getLoc().path);
  const r = resolved.get(path)!;

  useLayoutEffect(() => {
    document.documentElement.lang = r.locale;
    document.title = r.title;
  }, [r]);

  useEffect(() => {
    flushScroll();
  }, [path]);

  return (
    <Shell key={r.locale} locale={r.locale}>
      <Fragment key={path}>{r.element}</Fragment>
    </Shell>
  );
}

// The search palette and search page ask for /{locale}/search.json; answer it in-page.
const nativeFetch = typeof window.fetch === "function" ? window.fetch.bind(window) : null;
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const m = /^\/(ru|en)\/search\.json$/.exec(url);
  if (m) {
    return Promise.resolve(
      new Response(JSON.stringify(buildSearchIndex(m[1] as Locale)), { headers: { "Content-Type": "application/json" } }),
    );
  }
  if (!nativeFetch) return Promise.reject(new Error("fetch unavailable"));
  return nativeFetch(input, init);
};

setPrepare(resolve);
interceptLinks();
void start(locFromHash() ?? parse("/")).then(() => {
  createRoot(document.getElementById("root")!).render(<App />);
});
