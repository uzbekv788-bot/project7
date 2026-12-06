import "@fontsource/forum/400.css";
import "@fontsource/spectral/400.css";
import "@fontsource-variable/manrope/wght.css";
import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "404 — Легенда о Кратосе · The Legend of Kratos",
  robots: { index: false },
};

/** Bilingual 404 for any URL outside the site's routes. */
export default function GlobalNotFound() {
  return (
    <html lang="ru">
      <body className="min-h-dvh bg-obsidian font-serif text-marble antialiased">
        <main className="grain vignette relative grid min-h-dvh place-items-center overflow-hidden px-6 text-center">
          <div
            aria-hidden
            className="absolute inset-0"
            style={{ background: "radial-gradient(50% 50% at 50% 45%, rgba(156,195,213,.12), transparent 70%)" }}
          />
          <div className="relative z-[2]">
            <p className="eyebrow">404</p>
            <h1 className="mt-4 font-display text-5xl sm:text-7xl">Страница не найдена</h1>
            <p className="mt-4 text-lg text-marble-dim">Этот путь затерян в тумане Нифльхейма.</p>
            <p lang="en" className="mt-8 font-display text-3xl text-marble-dim">
              Page not found
            </p>
            <p lang="en" className="mt-2 text-marble-dim">
              This path is lost in the mists of Niflheim.
            </p>
            <div className="mt-10 flex flex-wrap justify-center gap-4">
              <Link href="/ru/" className="btn btn-primary">
                На главную
              </Link>
              <Link href="/en/" lang="en" className="btn btn-ghost">
                Go home
              </Link>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
