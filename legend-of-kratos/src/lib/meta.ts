import type { Metadata } from "next";
import { href, isLocale, type L, type Locale, tr } from "./i18n";

export async function resolveLocale(params: Promise<{ locale: string }>): Promise<Locale> {
  const { locale } = await params;
  return isLocale(locale) ? locale : "ru";
}

/** Per-page metadata with canonical URL and RU/EN alternates. */
export function pageMeta(locale: Locale, path: string, title: L | string, description: L | string): Metadata {
  return {
    title: tr(title, locale),
    description: tr(description, locale),
    alternates: {
      canonical: href(locale, path),
      languages: { ru: href("ru", path), en: href("en", path), "x-default": href("ru", path) },
    },
    openGraph: {
      title: tr(title, locale),
      description: tr(description, locale),
      url: href(locale, path),
      images: [{ url: "/og.png", width: 1200, height: 630 }],
    },
  };
}
