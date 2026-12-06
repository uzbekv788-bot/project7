import { Note, PageHero, SectionTitle } from "@/components/ui";
import { media } from "@/data/media";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Источники и лицензии", en: "Sources and licences" };
const lede = {
  ru: "Откуда взяты факты, изображения, шрифты и звук, и как мы отделяем канон от мифа и догадок.",
  en: "Where the facts, images, fonts and sound come from, and how we keep canon apart from myth and guesswork.",
};

const licenceUrl: Record<string, string> = {
  "CC0": "https://creativecommons.org/publicdomain/zero/1.0/",
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  "CC BY 2.5": "https://creativecommons.org/licenses/by/2.5/",
  "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
};

const factSources = [
  {
    name: { ru: "Сами игры серии God of War (2005–2026)", en: "The God of War games themselves (2005–2026)" },
    note: { ru: "Основной источник канона: сюжет, диалоги, кодекс и записи журнала.", en: "The primary source of canon: story, dialogue, codex and journal entries." },
  },
  {
    name: { ru: "PlayStation Blog и Santa Monica Studio", en: "PlayStation Blog and Santa Monica Studio" },
    note: { ru: "Официальные анонсы, даты выхода, интервью.", en: "Official announcements, release dates, interviews." },
    url: "https://blog.playstation.com/",
  },
  {
    name: { ru: "Интервью разработчиков (Game Informer, Polygon, Eurogamer)", en: "Developer interviews (Game Informer, Polygon, Eurogamer)" },
    note: { ru: "Только для записей с меткой «Подтверждено разработчиками»; источник указан в самой записи.", en: "Used only for entries labelled “Developer-confirmed”; the source is named in the entry." },
  },
  {
    name: { ru: "Гесиод, «Теогония»; Гомер; Аполлодор, «Мифологическая библиотека»", en: "Hesiod, Theogony; Homer; Apollodorus, Bibliotheca" },
    note: { ru: "Для разделов «Оригинальная мифология» греческих персонажей и мест.", en: "For the “Original mythology” sections on Greek characters and places." },
  },
  {
    name: { ru: "«Старшая Эдда», «Младшая Эдда» Снорри Стурлусона, «Сага об Инглингах»", en: "The Poetic Edda, Snorri Sturluson's Prose Edda, the Ynglinga saga" },
    note: { ru: "Для скандинавской мифологии и сравнения с версиями игры.", en: "For Norse mythology and comparison with the games' versions." },
  },
  {
    name: { ru: "Фанатские справочники по коллекционным предметам (PowerPyx)", en: "Community collectible guides (PowerPyx)" },
    note: {
      ru: "Только количества предметов по регионам, сверенные с итогами игры. Координаты не переносились.",
      en: "Only per-region item counts, checked against the game totals. No positions were copied.",
    },
    url: "https://www.powerpyx.com/",
  },
];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/sources", title, lede);
}

export default async function SourcesPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const rows = [...media].sort((a, b) => (a.era ?? "").localeCompare(b.era ?? "") || tr(a.title, locale).localeCompare(tr(b.title, locale), locale));
  const pd = media.filter((m) => m.license === "Public domain" || m.license === "CC0").length;

  return (
    <>
      <PageHero eyebrow={d.navGroups.museum} title={tr(title, locale)} lede={tr(lede, locale)} sigil="feather" />
      <div className="container-wide space-y-20 py-12">
        <section aria-labelledby="method" className="grid gap-10 lg:grid-cols-[18rem_1fr]">
          <SectionTitle id="method" eyebrow={ru ? "Метод" : "Method"} title={ru ? "Как мы проверяем" : "How we check"} />
          <div className="grid gap-5 md:grid-cols-2">
            {[
              {
                h: ru ? "Канон — только из игр" : "Canon comes only from the games",
                p: ru
                  ? "События, смерти и места описаны так, как они показаны в играх. Мы не дописываем недостающие сцены и не выдаём догадки за факты."
                  : "Events, deaths and places are described as the games show them. We don't fill in missing scenes or pass guesses off as facts.",
              },
              {
                h: ru ? "Миф отдельно от игры" : "Myth kept apart from the game",
                p: ru
                  ? "У каждого персонажа и места есть две колонки: версия God of War и оригинальная мифология. Они не смешиваются."
                  : "Every character and place has two columns: the God of War version and the original mythology. They are never mixed.",
              },
              {
                h: ru ? "Метки достоверности" : "Reliability labels",
                p: ru
                  ? "Тайны помечены: подтверждено игрой, подтверждено разработчиками, мифологическая отсылка или фанатская теория."
                  : "Secrets are labelled: confirmed by the game, confirmed by the developers, a reference to myth, or a fan theory.",
              },
              {
                h: ru ? "Карты — схемы, а не копии" : "Maps are schematics, not copies",
                p: ru
                  ? "Карты Девяти миров нарисованы нами для навигации. Это не игровые карты; предметы перечислены списком, без вымышленных координат. Полнота не гарантируется."
                  : "The Nine Realms maps are drawn by us for navigation. They are not the in-game maps; items are listed, never placed at invented positions. Completeness is not guaranteed.",
              },
            ].map((b) => (
              <div key={b.h} className="panel p-6">
                <h3 className="font-display text-xl text-gold-bright">{b.h}</h3>
                <p className="mt-2 text-[0.97rem] leading-relaxed text-marble-dim">{b.p}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="facts" className="grid gap-10 lg:grid-cols-[18rem_1fr]">
          <SectionTitle id="facts" eyebrow={ru ? "Факты" : "Facts"} title={ru ? "Источники сведений" : "Sources of information"} />
          <ul className="divide-y divide-gold/10 border-y border-gold/10">
            {factSources.map((s) => (
              <li key={s.name.en} className="py-4">
                <p className="font-display text-lg text-marble">
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="hover:text-gold-bright">
                      {tr(s.name, locale)} ↗
                    </a>
                  ) : (
                    tr(s.name, locale)
                  )}
                </p>
                <p className="mt-1 text-sm text-marble-dim">{tr(s.note, locale)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="images">
          <SectionTitle
            id="images"
            eyebrow={d.nav.gallery}
            title={ru ? "Изображения" : "Images"}
            lede={
              ru
                ? `${media.length} изображений с Викисклада: ${pd} в общественном достоянии, остальные под лицензиями Creative Commons. Файлы уменьшены и переведены в формат WebP; иных изменений нет. Скриншоты игр и изображения, созданные ИИ, не используются.`
                : `${media.length} images from Wikimedia Commons: ${pd} in the public domain, the rest under Creative Commons licences. Files were resized and converted to WebP; no other changes were made. No game screenshots and no AI-generated images are used.`
            }
          />
          <div className="mt-8 overflow-x-auto border border-gold/15">
            <table className="w-full min-w-[44rem] border-collapse font-sans text-sm">
              <thead>
                <tr className="bg-basalt text-left">
                  <th scope="col" className="label px-4 py-3 text-[0.62rem] text-gold">{ru ? "Изображение" : "Image"}</th>
                  <th scope="col" className="label px-4 py-3 text-[0.62rem] text-gold">{d.ui.credit}</th>
                  <th scope="col" className="label px-4 py-3 text-[0.62rem] text-gold">{d.ui.license}</th>
                  <th scope="col" className="label px-4 py-3 text-[0.62rem] text-gold">{ru ? "Оригинал" : "Original"}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id} className="border-t border-gold/10 align-top">
                    <td className="px-4 py-3">
                      <span className="flex items-start gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={m.src?.replace(/\.webp$/, "-sm.webp")} alt="" width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 border border-gold/15 object-cover" />
                        <span>
                          <span className="block text-marble">{tr(m.title, locale)}</span>
                          <span className="block text-xs text-ash">{tr(m.caption, locale)}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-marble-dim">{m.credit}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {m.license && licenceUrl[m.license] ? (
                        <a href={licenceUrl[m.license]} target="_blank" rel="noopener noreferrer license" className="text-gold underline decoration-gold/40 underline-offset-2 hover:text-gold-bright">
                          {m.license}
                        </a>
                      ) : (
                        <span className="text-marble-dim">{m.license === "Public domain" ? d.ui.publicDomain : m.license}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {m.sourceUrl && (
                        <a href={m.sourceUrl} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-gold underline decoration-gold/40 underline-offset-2 hover:text-gold-bright">
                          Wikimedia Commons ↗
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="other" className="grid gap-10 lg:grid-cols-[18rem_1fr]">
          <SectionTitle id="other" eyebrow={ru ? "Прочее" : "Other"} title={ru ? "Шрифты, 3D и звук" : "Fonts, 3D and sound"} />
          <dl className="grid gap-5 md:grid-cols-3">
            {[
              {
                t: ru ? "Шрифты" : "Fonts",
                b: ru
                  ? "Forum, Cormorant Garamond, Spectral, Manrope и Noto Sans Runic — все под лицензией SIL Open Font License 1.1, встроены в сайт через Fontsource."
                  : "Forum, Cormorant Garamond, Spectral, Manrope and Noto Sans Runic, all under the SIL Open Font License 1.1, self-hosted via Fontsource.",
              },
              {
                t: ru ? "3D-сцены" : "3D scenes",
                b: ru
                  ? "Храм на главной и модели оружия построены нами из простых форм в Three.js. Это стилизованные интерпретации, а не игровые модели."
                  : "The temple on the home page and the weapon models are built by us from simple shapes in Three.js. They are stylised interpretations, not in-game models.",
              },
              {
                t: ru ? "Звук" : "Sound",
                b: ru
                  ? "Низкий гул, ветер и треск огня синтезируются в браузере (Web Audio). Записей из игр нет. Звук выключен по умолчанию."
                  : "A low drone, wind and fire crackle are synthesised in the browser (Web Audio). There are no recordings from the games. Sound is off by default.",
              },
            ].map((x) => (
              <div key={x.t} className="panel p-6">
                <dt className="font-display text-xl text-gold-bright">{x.t}</dt>
                <dd className="mt-2 text-[0.95rem] leading-relaxed text-marble-dim">{x.b}</dd>
              </div>
            ))}
          </dl>
        </section>

        <Note>
          {ru ? (
            <>
              God of War и все связанные названия и персонажи — товарные знаки Sony Interactive Entertainment LLC. Этот сайт — неофициальный некоммерческий фан-проект и не связан с Sony или Santa Monica Studio. Нашли ошибку? Сверьтесь с играми и{" "}
              <a href={href(locale, "/secrets")} className="underline">
                метками достоверности
              </a>
              .
            </>
          ) : (
            <>
              God of War and all related names and characters are trademarks of Sony Interactive Entertainment LLC. This site is an unofficial, non-commercial fan project and is not affiliated with Sony or Santa Monica Studio. Found a mistake? Check it against the games and the{" "}
              <a href={href(locale, "/secrets")} className="underline">
                reliability labels
              </a>
              .
            </>
          )}
        </Note>
      </div>
    </>
  );
}
