import { OfficialImageFallback } from "@/components/MediaFigure";
import { GalleryGrid, type GalleryItem } from "@/components/gallery/GalleryGrid";
import { Note, PageHero, SectionTitle } from "@/components/ui";
import { characterById } from "@/data/characters";
import { games, gameById } from "@/data/games";
import { placeById } from "@/data/greek-places";
import { media } from "@/data/media";
import type { GameId } from "@/data/types";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Галерея", en: "Gallery" };
const lede = {
  ru: "Античные вазы, мозаики, скульптуры, картины XIX века и фотографии реальных мест: всё, из чего выросли мифы God of War. Только свободные изображения с указанием автора и лицензии.",
  en: "Ancient vases, mosaics, sculpture, 19th-century paintings and photographs of real places: everything the myths of God of War grew from. Only free images, each with its author and licence.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/gallery", title, lede);
}

export default async function GalleryPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";

  const items: GalleryItem[] = media.map((m) => {
    const ids = new Set<GameId>();
    for (const c of m.characters ?? []) for (const g of characterById[c]?.games ?? []) ids.add(g);
    for (const l of m.locations ?? []) for (const g of placeById[l]?.games ?? []) ids.add(g);
    for (const g of m.games ?? []) ids.add(g);
    return { ...m, gameIds: [...ids] };
  });
  const charIds = [...new Set(media.flatMap((m) => m.characters ?? []))].filter((c) => characterById[c]);
  const characterOptions = charIds.map((c) => ({ id: c, name: tr(characterById[c].name, locale) })).sort((a, b) => a.name.localeCompare(b.name, locale));
  const usedGames = new Set(items.flatMap((m) => m.gameIds));
  const gameOptions = [...games].sort((a, b) => a.chrono - b.chrono).filter((g) => usedGames.has(g.id)).map((g) => ({ id: g.id, name: g.title }));

  return (
    <>
      <PageHero eyebrow={d.navGroups.museum} title={tr(title, locale)} lede={tr(lede, locale)} sigil="mask">
        <Note>
          {ru
            ? "Здесь нет скриншотов игр и изображений, созданных ИИ. Кадры из God of War принадлежат Sony Interactive Entertainment — их можно посмотреть на официальных страницах, ссылки ниже."
            : "There are no game screenshots and no AI-generated images here. Frames from God of War belong to Sony Interactive Entertainment; see them on the official pages linked below."}
        </Note>
      </PageHero>
      <div className="container-wide py-12">
        <GalleryGrid
          items={items}
          locale={locale}
          characters={characterOptions}
          games={gameOptions}
          labels={{
            all: d.ui.all,
            era: d.ui.era,
            greek: d.ui.greek,
            norse: d.ui.norse,
            character: d.ui.characters,
            game: d.ui.game,
            kind: d.ui.type,
            artwork: ru ? "Искусство" : "Artwork",
            photo: ru ? "Фотографии мест" : "Photographs of places",
            reset: d.ui.reset,
            none: ru ? "Нет изображений для такого сочетания фильтров." : "No images match this combination of filters.",
            shown: ru ? "Показано" : "Showing",
            close: d.ui.close,
            prev: d.ui.previous,
            next: d.ui.next,
            gameHint: ru
              ? "Фильтр по игре показывает мифологическое искусство о персонажах и местах, которые появляются в этой игре."
              : "The game filter shows myth artwork about the characters and places that appear in that game.",
          }}
        />

        <section aria-labelledby="official" className="mt-20">
          <SectionTitle
            id="official"
            eyebrow={d.ui.officialSource}
            title={ru ? "Официальные кадры игр" : "Official game images"}
            lede={
              ru
                ? "Скриншоты, арты и трейлеры публикует Sony Interactive Entertainment. Мы не копируем их — открывайте оригиналы на официальных страницах."
                : "Screenshots, art and trailers are published by Sony Interactive Entertainment. We don't copy them; open the originals on the official pages."
            }
          />
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {(["gow2018", "ragnarok"] as GameId[]).map((g) => (
              <OfficialImageFallback
                key={g}
                className="min-h-64"
                title={gameById[g].title}
                body={d.ui.imageUnavailableBody}
                link={gameById[g].official}
                linkLabel={d.ui.viewOfficial}
              />
            ))}
            <OfficialImageFallback
              className="min-h-64"
              title="Santa Monica Studio"
              body={ru ? "Студия-разработчик серии: новости, арты и материалы о создании игр." : "The studio behind the series: news, art and behind-the-scenes material."}
              link="https://sms.playstation.com/"
              linkLabel={d.ui.officialSource}
            />
          </div>
          <p className="mt-6 font-sans text-sm text-marble-dim">
            {ru ? "Все авторы и лицензии собраны на странице " : "Every author and licence is listed on the "}
            <a href={href(locale, "/sources")} className="text-gold-bright underline decoration-gold/40 underline-offset-2">
              {ru ? "«Источники»" : "Sources page"}
            </a>
            .
          </p>
        </section>
      </div>
    </>
  );
}
