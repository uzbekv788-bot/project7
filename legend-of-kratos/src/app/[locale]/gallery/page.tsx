import { GalleryGrid, type GalleryItem } from "@/components/gallery/GalleryGrid";
import { PageHero } from "@/components/ui";
import { characterById } from "@/data/characters";
import { games } from "@/data/games";
import { media } from "@/data/media";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Галерея", en: "Gallery" };
const lede = {
  ru: "Кадры, ключевые арты и рендеры из игр God of War — от штурма Олимпа до Фимбулвинтера и Валгаллы.",
  en: "Screenshots, key art and renders from the God of War games, from the assault on Olympus to Fimbulwinter and Valhalla.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/gallery", title, lede);
}

export default async function GalleryPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";

  const items: GalleryItem[] = media.filter((m) => !m.portrait).map((m) => ({ ...m, gameIds: [...(m.games ?? [])] }));
  const charIds = [...new Set(items.flatMap((m) => m.characters ?? []))].filter((c) => characterById[c]);
  const characterOptions = charIds.map((c) => ({ id: c, name: tr(characterById[c].name, locale) })).sort((a, b) => a.name.localeCompare(b.name, locale));
  const usedGames = new Set(items.flatMap((m) => m.gameIds));
  const gameOptions = [...games].sort((a, b) => a.chrono - b.chrono).filter((g) => usedGames.has(g.id)).map((g) => ({ id: g.id, name: g.title }));

  return (
    <>
      <PageHero eyebrow={d.navGroups.museum} title={tr(title, locale)} lede={tr(lede, locale)} sigil="mask" />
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
            screenshot: ru ? "Кадры из игр" : "Screenshots",
            art: ru ? "Ключевые арты" : "Key art",
            render: ru ? "Рендеры и концепт-арт" : "Renders and concept art",
            reset: d.ui.reset,
            none: ru ? "Нет изображений для такого сочетания фильтров." : "No images match this combination of filters.",
            shown: ru ? "Показано" : "Showing",
            close: d.ui.close,
            prev: d.ui.previous,
            next: d.ui.next,
          }}
        />
        <p className="mt-10 font-sans text-sm text-marble-dim">
          {ru ? "Все изображения © Sony Interactive Entertainment · Santa Monica Studio. Источник каждого кадра — на странице " : "All images © Sony Interactive Entertainment · Santa Monica Studio. The source of every image is listed on the "}
          <a href={href(locale, "/sources")} className="text-gold-bright underline decoration-gold/40 underline-offset-2">
            {ru ? "«Источники»" : "Sources page"}
          </a>
          .
        </p>
      </div>
    </>
  );
}
