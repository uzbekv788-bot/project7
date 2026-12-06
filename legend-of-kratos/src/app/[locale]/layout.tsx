import "@fontsource/forum/400.css";
import "@fontsource/spectral/300.css";
import "@fontsource/spectral/400.css";
import "@fontsource/spectral/400-italic.css";
import "@fontsource/spectral/600.css";
import "@fontsource/cormorant-garamond/500-italic.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource-variable/manrope/wght.css";
import "@fontsource/noto-sans-runic/400.css";
import "../globals.css";

import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { isLocale, locales, type Locale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { siteUrl } from "@/lib/site";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { BackToTop } from "@/components/BackToTop";
import { SoundProvider } from "@/components/sound/SoundProvider";
import { SearchPalette } from "@/components/SearchPalette";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}
export const dynamicParams = false;

export const viewport: Viewport = {
  themeColor: "#0a0908",
  colorScheme: "dark",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const l: Locale = isLocale(locale) ? locale : "ru";
  const d = getDictionary(l);
  const description =
    l === "ru"
      ? "Интерактивная двуязычная энциклопедия саги о Кратосе: от Спарты и Олимпа до Девяти миров. Хронология, персонажи, битвы, оружие и карты-схемы."
      : "An interactive bilingual encyclopedia of the saga of Kratos, from Sparta and Olympus to the Nine Realms. Timeline, characters, battles, weapons and schematic maps.";
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `${d.siteName} — ${d.tagline}`, template: `%s · ${d.siteName}` },
    description,
    applicationName: d.siteName,
    openGraph: {
      type: "website",
      siteName: d.siteName,
      title: d.siteName,
      description,
      locale: l === "ru" ? "ru_RU" : "en_US",
      images: [{ url: "/og.png", width: 1200, height: 630, alt: d.siteName }],
    },
    twitter: { card: "summary_large_image", title: d.siteName, description, images: ["/og.png"] },
    icons: { icon: "/favicon.svg" },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const d = getDictionary(locale);

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="min-h-dvh bg-obsidian font-serif text-marble antialiased">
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
      </body>
    </html>
  );
}
