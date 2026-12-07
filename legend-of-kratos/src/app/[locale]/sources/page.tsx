import { Note, PageHero, SectionTitle } from "@/components/ui";
import { media } from "@/data/media";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Источники и лицензии", en: "Sources and licences" };
const lede = {
  ru: "Откуда взяты факты, изображения, 3D-модель, шрифты и музыка.",
  en: "Where the facts, images, 3D model, fonts and music come from.",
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
  const sourceCount = new Set(media.map((m) => m.sourceUrl).filter(Boolean)).size;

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
                h: ru ? "Карты — по игровой географии" : "Maps follow the in-game geography",
                p: ru
                  ? "Sony и Santa Monica Studio не публикуют изображения внутриигровых карт, поэтому карты Девяти миров воссозданы по проверенной географии игр: регионы и связи между ними. Предметы перечислены списком, без выдуманных координат."
                  : "Sony and Santa Monica Studio do not publish images of the in-game maps, so the Nine Realms maps are reconstructed from the games' verified geography: regions and how they connect. Items are listed, never placed at invented positions.",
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
                ? `${media.length} официальных изображений God of War © Sony Interactive Entertainment · Santa Monica Studio: скриншоты, ключевые арты и рендеры с ${sourceCount} страниц Steam, PlayStation.com, PlayStation Store, PlayStation Blog и официальных фан-китов Santa Monica Studio. Файлы обрезаны и переведены в WebP. Изображений, созданных ИИ, нет.`
                : `${media.length} official God of War images © Sony Interactive Entertainment · Santa Monica Studio: screenshots, key art and renders from ${sourceCount} pages on Steam, PlayStation.com, the PlayStation Store, the PlayStation Blog and the official Santa Monica Studio fan kits. Files were cropped and converted to WebP. No AI-generated images are used.`
            }
          />
          <div className="mt-8 overflow-x-auto border border-gold/15">
            <table className="w-full min-w-[44rem] border-collapse font-sans text-sm">
              <thead>
                <tr className="bg-basalt text-left">
                  <th scope="col" className="label px-4 py-3 text-[0.62rem] text-gold">{ru ? "Изображение" : "Image"}</th>
                  <th scope="col" className="label px-4 py-3 text-[0.62rem] text-gold">{d.ui.credit}</th>
                  <th scope="col" className="label px-4 py-3 text-[0.62rem] text-gold">{ru ? "Источник" : "Source"}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id} className="border-t border-gold/10 align-top">
                    <td className="px-4 py-3">
                      <span className="flex items-start gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={m.src.replace(/\.webp$/, "-sm.webp")} alt="" width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 border border-gold/15 object-cover" />
                        <span>
                          <span className="block text-marble">{tr(m.title, locale)}</span>
                          <span className="block text-xs text-ash">{tr(m.caption, locale)}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-marble-dim">{m.credit}</td>
                    <td className="px-4 py-3">
                      {m.sourceUrl ? (
                        <a href={m.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-gold underline decoration-gold/40 underline-offset-2 hover:text-gold-bright">
                          {m.sourceName ?? m.sourceUrl} ↗
                        </a>
                      ) : (
                        <span className="text-marble-dim">{ru ? "Предоставлено владельцем сайта" : "Supplied by the site owner"}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="other" className="grid gap-10 lg:grid-cols-[18rem_1fr]">
          <SectionTitle id="other" eyebrow={ru ? "Прочее" : "Other"} title={ru ? "Шрифты, 3D и музыка" : "Fonts, 3D and music"} />
          <dl className="grid gap-5 md:grid-cols-3">
            {[
              {
                t: ru ? "Шрифты" : "Fonts",
                b: ru
                  ? "Forum, Cormorant Garamond, Spectral, Manrope и Noto Sans Runic — все под лицензией SIL Open Font License 1.1, встроены в сайт через Fontsource."
                  : "Forum, Cormorant Garamond, Spectral, Manrope and Noto Sans Runic, all under the SIL Open Font License 1.1, self-hosted via Fontsource.",
              },
              {
                t: ru ? "3D-модель" : "3D model",
                b: ru
                  ? "«Blades Of Chaos» — модель автора Cynerix (Sketchfab), лицензия CC BY 4.0. Геометрия и материалы не изменены; текстуры сжаты для загрузки в браузере."
                  : "“Blades Of Chaos” by Cynerix (Sketchfab), licensed CC BY 4.0. Geometry and materials are unchanged; textures were compressed for the browser.",
                link: { url: "https://sketchfab.com/3d-models/blades-of-chaos-6ab83ef3679f4aa0a80e9898a2fd2a7e", label: "Sketchfab ↗" },
              },
              {
                t: ru ? "Музыка" : "Music",
                b: ru
                  ? "Bear McCreary — God of War Ragnarök (Original Soundtrack), © Sony Interactive Entertainment. Файл предоставлен владельцем сайта. Музыка включается только по нажатию."
                  : "Bear McCreary, God of War Ragnarök (Original Soundtrack), © Sony Interactive Entertainment. The file was supplied by the site owner. Music plays only when you press play.",
              },
            ].map((x: { t: string; b: string; link?: { url: string; label: string } }) => (
              <div key={x.t} className="panel p-6">
                <dt className="font-display text-xl text-gold-bright">{x.t}</dt>
                <dd className="mt-2 text-[0.95rem] leading-relaxed text-marble-dim">
                  {x.b}
                  {x.link && (
                    <>
                      {" "}
                      <a href={x.link.url} target="_blank" rel="noopener noreferrer" className="text-gold underline decoration-gold/40 underline-offset-2 hover:text-gold-bright">
                        {x.link.label}
                      </a>
                    </>
                  )}
                </dd>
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
