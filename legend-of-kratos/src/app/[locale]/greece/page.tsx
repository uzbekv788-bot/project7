import { GreekAtlas, type PlaceView } from "@/components/greece/GreekAtlas";
import { Note, PageHero } from "@/components/ui";
import { characterById } from "@/data/characters";
import { gameById } from "@/data/games";
import { greekPlaces, placeGroups } from "@/data/greek-places";
import { eventById } from "@/data/history";
import { mediaById } from "@/data/media";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Места Греции", en: "Places of Greece" };
const lede = {
  ru: "Спарта, Олимп, Аид, Атлантида и Ящик Пандоры: каждое место — в двух версиях. Что о нём показывает игра, и что это место на самом деле: реальный город, место из мифа или выдумка серии.",
  en: "Sparta, Olympus, Hades, Atlantis and Pandora's Temple, each in two versions: what the game shows, and what the place really is: a real city, a place from myth, or an invention of the series.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/greece", title, lede);
}

export default async function GreecePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const places: PlaceView[] = greekPlaces.map((p) => ({
    id: p.id,
    name: tr(p.name, locale),
    nature: p.nature,
    group: p.group,
    games: p.games.map((g) => gameById[g].short),
    inGame: tr(p.inGame, locale),
    outside: tr(p.outside, locale),
    events: (p.events ?? []).filter((e) => eventById[e]).map((e) => ({ id: e, title: tr(eventById[e].title, locale) })),
    characters: (p.characters ?? []).filter((c) => characterById[c]).map((c) => ({ id: c, name: tr(characterById[c].name, locale) })),
    image: p.image ? mediaById[p.image] : undefined,
  }));

  return (
    <>
      <PageHero eyebrow={d.navGroups.worlds} title={tr(title, locale)} lede={tr(lede, locale)} sigil="lightning">
        <Note>
          {ru
            ? "Греческие игры не дают единой карты мира, поэтому места описаны, а не нанесены на схему. Расстояния и взаимное расположение в играх часто условны."
            : "The Greek games never give a single map of the world, so the places are described rather than plotted. Distances and layout in the games are often symbolic."}
        </Note>
      </PageHero>
      <div className="container-wide py-12">
        <GreekAtlas
          places={places}
          groups={placeGroups.map((g) => ({ id: g.id, name: tr(g.name, locale) }))}
          locale={locale}
          historyBase={href(locale, "/history")}
          profileBase={href(locale, "/characters/")}
          labels={{
            all: d.ui.all,
            nature: ru ? { real: "Реальное место", myth: "Место из мифа", game: "Создано для игры" } : { real: "Real place", myth: "Place from myth", game: "Created for the game" },
            natureHelp: ru
              ? {
                  real: "Существует или существовало в реальном мире.",
                  myth: "Описано в греческих мифах или античной литературе.",
                  game: "Придумано для серии, иногда с мифологическим именем.",
                }
              : {
                  real: "Exists, or existed, in the real world.",
                  myth: "Described in Greek myth or ancient literature.",
                  game: "Invented for the series, sometimes with a mythic name.",
                },
            inGame: ru ? "В God of War" : "In God of War",
            outside: ru ? "За пределами игры" : "Outside the game",
            story: d.ui.story,
            characters: d.ui.characters,
            games: d.ui.games,
            filter: d.ui.filters,
            none: d.ui.noResults,
          }}
        />
      </div>
    </>
  );
}
