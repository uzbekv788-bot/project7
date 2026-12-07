import Link from "next/link";
import { href, type Locale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { navGroups } from "@/lib/site";
import { Sigil } from "./Sigil";

export function SiteFooter({ locale }: { locale: Locale }) {
  const d = getDictionary(locale);
  const ru = locale === "ru";
  return (
    <footer className="relative mt-32 border-t border-gold/15 bg-basalt">
      <div className="meander" aria-hidden />
      <div className="container-wide grid gap-12 py-16 lg:grid-cols-[1.2fr_2fr]">
        <div>
          <Link href={href(locale, "/")} className="inline-flex items-center gap-3 text-marble">
            <Sigil name="omega" size={34} className="text-gold" />
            <span className="font-display text-xl tracking-[0.14em]">{d.siteNameUpper}</span>
          </Link>
          <p className="mt-4 max-w-sm font-italic text-lg italic text-marble-dim">{d.tagline}</p>

        </div>
        <nav aria-label={ru ? "Карта сайта" : "Site map"} className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {navGroups.map((g) => (
            <div key={g.key}>
              <h2 className="eyebrow mb-4">{d.navGroups[g.key]}</h2>
              <ul className="space-y-2">
                {g.items.map((i) => (
                  <li key={i.key}>
                    <Link href={href(locale, i.path)} className="font-sans text-sm text-marble-dim transition-colors hover:text-gold-bright">
                      {d.nav[i.key]}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t border-gold/10">
        <div className="container-wide flex flex-col gap-3 py-6 font-sans text-xs text-ash sm:flex-row sm:items-center sm:justify-between">
          <p>{ru ? "Личный фан-проект." : "A personal fan project."}</p>
          <p>God of War © Sony Interactive Entertainment · Santa Monica Studio</p>
        </div>
      </div>
    </footer>
  );
}
