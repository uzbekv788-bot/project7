import { GreekAtlas, type PlaceView } from "@/components/greece/GreekAtlas";
import { MediaFigure } from "@/components/MediaFigure";
import { PageHero } from "@/components/ui";
import { characterById } from "@/data/characters";
import { gameById } from "@/data/games";
import { greekPlaces, placeGroups } from "@/data/greek-places";
import { eventById } from "@/data/history";
import { mediaById, mediaFor } from "@/data/media";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Места Греции", en: "Places of Greece" };
const lede = {
  ru: "Спарта, Олимп, Аид, Атлантида и Храм Пандоры — места греческой саги Кратоса и то, что о них рассказывает миф.",
  en: "Sparta, Olympus, Hades, Atlantis and Pandora's Temple: the places of Kratos's Greek saga, and what the myths tell of them.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/greece", title, lede);
}

export default async function GreecePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const worldMap = mediaById["gow3-world-map-concept"];
  const places: PlaceView[] = greekPlaces.map((p) => ({
    id: p.id,
    name: tr(p.name, locale),
    group: p.group,
    games: p.games.map((g) => gameById[g].short),
    inGame: tr(p.inGame, locale),
    myth: p.myth ? tr(p.myth, locale) : undefined,
    events: (p.events ?? []).filter((e) => eventById[e]).map((e) => ({ id: e, title: tr(eventById[e].title, locale) })),
    characters: (p.characters ?? []).filter((c) => characterById[c]).map((c) => ({ id: c, name: tr(characterById[c].name, locale) })),
    images: mediaFor({ location: p.id }),
  }));

  return (
    <>
      <PageHero eyebrow={d.navGroups.worlds} title={tr(title, locale)} lede={tr(lede, locale)} sigil="lightning" />
      {worldMap && (
        <div className="container-wide pt-12">
          <MediaFigure item={worldMap} locale={locale} aspect="aspect-[16/9]" priority />
        </div>
      )}
      <div className="container-wide py-12">
        <GreekAtlas
          places={places}
          groups={placeGroups.map((g) => ({ id: g.id, name: tr(g.name, locale) }))}
          locale={locale}
          historyBase={href(locale, "/history")}
          profileBase={href(locale, "/characters/")}
          labels={{
            inGame: ru ? "В God of War" : "In God of War",
            myth: d.ui.mythVersion,
            story: d.ui.story,
            characters: d.ui.characters,
            sections: ru ? "Разделы" : "Sections",
          }}
        />
      </div>
    </>
  );
}
