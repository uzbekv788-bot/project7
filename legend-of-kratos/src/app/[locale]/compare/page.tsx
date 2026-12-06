import Link from "next/link";
import { Sigil } from "@/components/Sigil";
import { Reveal } from "@/components/client";
import { Breadcrumbs } from "@/components/ui";
import { compareRows } from "@/data/compare";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Греция и Север", en: "Greek vs Norse" };
const lede = {
  ru: "Два Кратоса, два пантеона, две эпохи одной жизни. Сравнение по темам: от оружия и врагов до камеры и голоса.",
  en: "Two versions of Kratos, two pantheons, two eras of one life. A side-by-side by theme, from weapons and enemies to the camera and the voice.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/compare", title, lede);
}

export default async function ComparePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  return (
    <>
      <header className="relative overflow-hidden border-b border-gold/10 pt-[calc(var(--header-h)+2.5rem)]">
        <div aria-hidden className="absolute inset-0 grid grid-cols-2">
          <div className="bg-[radial-gradient(ellipse_at_30%_40%,rgba(224,112,42,.18),transparent_65%),linear-gradient(180deg,#1a120b,#0a0908)]" />
          <div className="bg-[radial-gradient(ellipse_at_70%_40%,rgba(156,195,213,.16),transparent_65%),linear-gradient(180deg,#0d1316,#0a0908)]" />
        </div>
        <div className="container-wide relative pb-14">
          <Breadcrumbs items={[{ label: d.nav.home, href: href(locale, "/") }, { label: tr(title, locale) }]} />
          <h1 className="sr-only">{tr(title, locale)}</h1>
          <div className="relative mt-8 grid grid-cols-2 items-end gap-6">
            <div aria-hidden className="absolute -top-24 bottom-0 left-1/2 w-px bg-gradient-to-b from-transparent via-gold/40 to-gold/10" />
            <div>
              <Sigil name="lightning" size={52} className="text-ember" />
              <p className="label mt-4 text-ember">{d.ui.greek}</p>
              <p aria-hidden className="mt-2 font-display text-[clamp(2.4rem,7vw,5.5rem)] leading-[0.95] text-marble">{ru ? "Греция" : "Greece"}</p>
            </div>
            <div className="text-right">
              <Sigil name="rune" size={52} className="ml-auto text-frost" />
              <p className="label mt-4 text-frost">{d.ui.norse}</p>
              <p aria-hidden className="mt-2 font-display text-[clamp(2.4rem,7vw,5.5rem)] leading-[0.95] text-marble">{ru ? "Север" : "The North"}</p>
            </div>
          </div>
          <p className="mx-auto mt-8 max-w-2xl text-center text-lg text-marble-dim">{tr(lede, locale)}</p>
                  </div>
      </header>

      <div className="container-wide py-14">
        <nav aria-label={ru ? "Темы" : "Topics"} className="mb-12 flex flex-wrap justify-center gap-2">
          {compareRows.map((r) => (
            <a key={r.id} href={`#${r.id}`} className="chip">
              {tr(r.topic, locale)}
            </a>
          ))}
        </nav>

        <div className="hidden grid-cols-[1fr_12rem_1fr] gap-6 border-b border-gold/15 pb-3 md:grid">
          <p className="label text-ember">{d.ui.greek}</p>
          <p className="label text-center text-ash">{ru ? "Тема" : "Theme"}</p>
          <p className="label text-right text-frost">{d.ui.norse}</p>
        </div>

        <div>
          {compareRows.map((r) => (
            <Reveal key={r.id}>
              <section id={r.id} aria-labelledby={`${r.id}-t`} className="grid scroll-mt-28 gap-4 border-b border-gold/10 py-8 md:grid-cols-[1fr_12rem_1fr] md:gap-6">
                <h2 id={`${r.id}-t`} className="order-first text-center font-display text-2xl text-gold-bright md:order-none md:col-start-2 md:row-start-1 md:self-center">
                  {tr(r.topic, locale)}
                </h2>
                <div className="border-l-2 border-ember/50 bg-ember/[0.04] p-5 md:col-start-1 md:row-start-1">
                  <p className="label mb-2 text-[0.6rem] text-ember md:hidden">{d.ui.greek}</p>
                  <p className="text-[1.02rem] leading-relaxed text-marble">{tr(r.greek, locale)}</p>
                </div>
                <div className="border-r-2 border-frost/50 bg-frost/[0.04] p-5 md:col-start-3 md:row-start-1 md:text-right">
                  <p className="label mb-2 text-[0.6rem] text-frost md:hidden">{d.ui.norse}</p>
                  <p className="text-[1.02rem] leading-relaxed text-marble">{tr(r.norse, locale)}</p>
                </div>
              </section>
            </Reveal>
          ))}
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-2">
          <Link href={href(locale, "/history#born-in-sparta")} className="panel lift block p-7">
            <p className="label text-ember">{d.ui.greek}</p>
            <p className="mt-2 font-display text-2xl text-marble">{ru ? "Читать греческую историю" : "Read the Greek story"}</p>
            <p className="mt-2 font-sans text-sm text-marble-dim">{ru ? "От Спарты до падения Олимпа" : "From Sparta to the fall of Olympus"} →</p>
          </Link>
          <Link href={href(locale, "/history#ashes")} className="panel-frost panel lift block p-7 md:text-right">
            <p className="label text-frost">{d.ui.norse}</p>
            <p className="mt-2 font-display text-2xl text-marble">{ru ? "Читать скандинавскую историю" : "Read the Norse story"}</p>
            <p className="mt-2 font-sans text-sm text-marble-dim">{ru ? "От пепла Фэй до Рагнарёка" : "From Faye's ashes to Ragnarök"} →</p>
          </Link>
        </div>
      </div>
    </>
  );
}
