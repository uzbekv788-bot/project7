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
          <p className="mt-6 max-w-md font-sans text-[0.82rem] leading-relaxed text-ash">
            {ru
              ? "Неофициальный некоммерческий фан-проект. God of War и все связанные имена и знаки принадлежат Sony Interactive Entertainment. Сайт не связан с Sony или Santa Monica Studio. Тексты написаны для этого сайта; изображения — официальные материалы Sony Interactive Entertainment и Santa Monica Studio с указанием источников (см. «Источники»)."
              : "An unofficial, non-commercial fan project. God of War and all related names and marks belong to Sony Interactive Entertainment. This site is not affiliated with Sony or Santa Monica Studio. Texts are written for this site; images are official Sony Interactive Entertainment and Santa Monica Studio material, credited to their sources (see Sources)."}
          </p>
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
          <p>{ru ? "Создано с уважением к игре и к мифам." : "Made with respect for the games and for the myths."}</p>
          <p className="flex gap-4">
            <a href="https://www.playstation.com/games/god-of-war-ragnarok/" className="hover:text-gold-bright" rel="noopener noreferrer" target="_blank">
              PlayStation.com ↗
            </a>
            <a href="https://sms.playstation.com/" className="hover:text-gold-bright" rel="noopener noreferrer" target="_blank">
              Santa Monica Studio ↗
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
