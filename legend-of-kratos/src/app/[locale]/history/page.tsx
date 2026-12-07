import Link from "next/link";
import { ChapterNav, ReadingProgress, SpoilerGate } from "@/components/client";
import { GameTag, Note, PageHero } from "@/components/ui";
import { characterById } from "@/data/characters";
import { chapters, eventById } from "@/data/history";
import { chapterImage } from "@/data/chapter-media";
import { Attribution, MediaFigure } from "@/components/MediaFigure";
import type { Era } from "@/data/types";
import { getDictionary } from "@/lib/dictionary";
import { href, type Locale, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "История Кратоса", en: "The Life of Kratos" };
const lede = {
  ru: "Полная биография в порядке событий — от спартанской агогэ до Рагнарёка. Для каждого события: что произошло, почему, кто участвовал, к чему привело и в какой игре это показано.",
  en: "The complete biography in story order, from the Spartan agoge to Ragnarök. For every event: what happened, why, who was involved, what it led to and which game shows it.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/history", title, lede);
}

const eraIntro: Record<Era, { ru: string; en: string }> = {
  greek: {
    ru: "Спарта, Олимп и месть, которая разрушила мир.",
    en: "Sparta, Olympus and a revenge that destroyed the world.",
  },
  transition: {
    ru: "Годы, о которых игры почти молчат.",
    en: "Years the games say almost nothing about.",
  },
  norse: {
    ru: "Мидгард, Атрей и попытка стать другим.",
    en: "Midgard, Atreus and the attempt to become someone else.",
  },
};

function Who({ ids, extra, locale }: { ids: string[]; extra?: string; locale: Locale }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {ids.map((id) => {
        const c = characterById[id];
        if (!c) return null;
        return (
          <li key={id}>
            <Link href={href(locale, `/characters/${id}`)} className="chip !min-h-8 !px-2.5 !py-1 !text-[0.72rem]">
              {tr(c.name, locale)}
            </Link>
          </li>
        );
      })}
      {extra && <li className="chip !min-h-8 !px-2.5 !py-1 !text-[0.72rem] !border-dashed">{extra}</li>}
    </ul>
  );
}

export default async function HistoryPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  let lastEra: Era | null = null;

  return (
    <>
      <ReadingProgress label={d.ui.readingProgress} />
      <PageHero eyebrow={d.ui.biography} title={tr(title, locale)} lede={tr(lede, locale)} sigil="spartan" tone="both">
        <Note>
          {ru
            ? "Здесь только то, что показано в играх. Пробелы в истории остаются пробелами; догадки и теории собраны отдельно в разделе «Тайны» и помечены."
            : "Only what the games show is told here. Gaps in the story stay gaps; guesses and theories are collected separately, and labelled, in Secrets."}
        </Note>
      </PageHero>

      <SpoilerGate title={d.ui.spoilerTitle} body={d.ui.spoilerBody} accept={d.ui.spoilerAccept} remember={d.ui.spoilerRemember}>
        <div className="container-wide grid gap-12 py-16 lg:grid-cols-[16rem_1fr] xl:grid-cols-[18rem_1fr]">
          <aside className="hidden lg:block">
            <div className="sticky top-[calc(var(--header-h)+2rem)] max-h-[calc(100dvh-var(--header-h)-3rem)] overflow-y-auto pb-8">
              <ChapterNav label={d.ui.chapters} items={chapters.map((c) => ({ id: c.id, label: tr(c.title, locale) }))} />
            </div>
          </aside>

          <div className="min-w-0">
            {/* Mobile chapter index */}
            <details className="panel mb-10 lg:hidden">
              <summary className="label flex min-h-12 cursor-pointer items-center px-5 text-gold">{d.ui.chapters}</summary>
              <ol className="grid gap-1 px-5 pb-5 sm:grid-cols-2">
                {chapters.map((c, i) => (
                  <li key={c.id}>
                    <a href={`#${c.id}`} className="block py-1.5 font-sans text-sm text-marble-dim hover:text-gold-bright">
                      {String(i + 1).padStart(2, "0")} · {tr(c.title, locale)}
                    </a>
                  </li>
                ))}
              </ol>
            </details>

            {chapters.map((ch, ci) => {
              const eraBreak = ch.era !== lastEra;
              lastEra = ch.era;
              const tone = ch.era === "norse" ? "text-frost" : ch.era === "transition" ? "text-parchment" : "text-gold";
              return (
                <div key={ch.id}>
                  {eraBreak && (
                    <div className="mb-14 mt-4 first:mt-0">
                      <p className={`eyebrow ${ch.era === "norse" ? "!text-frost" : ""}`}>{d.ui.era}</p>
                      <h2 className="mt-2 font-display text-[clamp(2.4rem,5vw,4rem)] leading-none text-marble">{d.ui[ch.era]}</h2>
                      <p className="mt-3 font-italic text-xl italic text-marble-dim">{tr(eraIntro[ch.era], locale)}</p>
                      <div className={`mt-6 h-px w-full ${ch.era === "norse" ? "bg-gradient-to-r from-frost/50 to-transparent" : "bg-gradient-to-r from-gold/50 to-transparent"}`} />
                    </div>
                  )}
                  <section id={ch.id} aria-labelledby={`${ch.id}-t`} className="mb-20 scroll-mt-28">
                    {chapterImage(ch.id) && (
                      <div className="mb-8">
                        <MediaFigure item={chapterImage(ch.id)!} locale={locale} aspect="aspect-[21/9]" showCaption={false} sizes="100vw" />
                        <Attribution item={chapterImage(ch.id)!} locale={locale} className="mt-2" />
                      </div>
                    )}
                    <header className="mb-8">
                      <p className={`label ${tone}`}>
                        {d.ui.chapter} {String(ci + 1).padStart(2, "0")}
                      </p>
                      <h3 id={`${ch.id}-t`} className="mt-2 font-display text-4xl text-marble sm:text-5xl">
                        {tr(ch.title, locale)}
                      </h3>
                      <p className="mt-1 font-italic text-xl italic text-parchment">{tr(ch.subtitle, locale)}</p>
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {ch.games.map((g) => (
                          <GameTag key={g} id={g} locale={locale} link />
                        ))}
                      </div>
                      <p className="mt-5 max-w-3xl text-lg text-marble-dim">{tr(ch.intro, locale)}</p>
                    </header>

                    <ol className="space-y-6">
                      {ch.events.map((eid) => {
                        const e = eventById[eid];
                        if (!e) return null;
                        return (
                          <li key={e.id}>
                            <article id={e.id} aria-labelledby={`${e.id}-t`} className={`scroll-mt-28 p-6 sm:p-8 ${e.era === "norse" ? "panel-frost" : "panel"}`}>
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <h4 id={`${e.id}-t`} className="font-display text-2xl text-marble sm:text-3xl">
                                  {tr(e.title, locale)}
                                </h4>
                                <GameTag id={e.game} locale={locale} link />
                              </div>
                              <dl className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-2">
                                <div className="md:col-span-2">
                                  <dt className="label text-gold">{d.ui.whatHappened}</dt>
                                  <dd className="mt-2 text-marble">{tr(e.what, locale)}</dd>
                                </div>
                                <div>
                                  <dt className="label text-gold">{d.ui.why}</dt>
                                  <dd className="mt-2 text-[0.98rem] text-marble-dim">{tr(e.why, locale)}</dd>
                                </div>
                                <div>
                                  <dt className="label text-gold">{d.ui.consequences}</dt>
                                  <dd className="mt-2 text-[0.98rem] text-marble-dim">{tr(e.consequences, locale)}</dd>
                                </div>
                                <div className="md:col-span-2">
                                  <dt className="label text-gold">{d.ui.who}</dt>
                                  <dd className="mt-3">
                                    <Who ids={e.who} extra={e.whoExtra ? tr(e.whoExtra, locale) : undefined} locale={locale} />
                                  </dd>
                                </div>
                              </dl>
                            </article>
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                </div>
              );
            })}
          </div>
        </div>
      </SpoilerGate>
    </>
  );
}
