import type { MapLabels } from "@/components/realms/RealmMap";
import type { Locale } from "./i18n";
import { getDictionary } from "./dictionary";

export function realmMapLabels(locale: Locale): MapLabels {
  const d = getDictionary(locale);
  const ru = locale === "ru";
  return {
    game2018: "God of War (2018)",
    gameRagnarok: "Ragnarök",
    schematic: d.ui.schematicNote,
    schematicLong: ru
      ? "Изображения игровых карт официально не публикуются, поэтому карта воссоздана по проверенной географии игры: регионы и пути между ними."
      : "Images of the in-game maps are not officially published, so this map is reconstructed from the game's verified geography: regions and the routes between them.",
    zoomIn: d.ui.zoomIn,
    zoomOut: d.ui.zoomOut,
    reset: d.ui.resetView,
    hint: ru ? "Колесо или щипок — масштаб, перетаскивание — перемещение, клавиши: + − стрелки 0" : "Wheel or pinch to zoom, drag to pan; keys: + − arrows 0",
    locations: d.ui.locations,
    location: d.ui.location,
    realm: d.ui.realm,
    story: d.ui.story,
    characters: d.ui.characters,
    enemies: d.ui.enemies,
    facts: d.ui.facts,
    images: d.ui.screenshots,
    connected: d.ui.connected,
    collectibles: d.ui.collectibles,
    layers: d.ui.layers,
    verified: d.ui.verifiedCounts,
    noPositions: d.ui.noPositions,
    totalOnly: ru
      ? "Для этого типа нет проверенной разбивки по регионам — показываем только общий итог по игре."
      : "No verified per-region breakdown for this type: only the game total is shown.",
    wholeRealm: ru ? "Весь мир (без разбивки на регионы)" : "Whole realm (no regional breakdown)",
    realmTotal: ru ? "Итого в этом мире" : "Total in this realm",
    gameTotal: ru ? "Всего в игре" : "Game total",
    region: ru ? "Регион" : "Region",
    close: d.ui.close,
    about: ru ? "О мире" : "About the realm",
    myth: d.ui.mythVersion,
    events: d.ui.keyEvents,
    noLocations: ru ? "В этой игре здесь нет исследуемых мест." : "There are no places to explore here in this game.",
    imageUnavailable: d.ui.imageUnavailable,
    imageUnavailableBody: d.ui.imageUnavailableBody,
    official: d.ui.viewOfficial,
    officialName: ru ? "В английской версии" : "English release name",
    valkyrie: ru ? "Валькирия" : "Valkyrie",
    hub: ru ? "Центр" : "Hub",
    regionKind: ru ? "Регион" : "Region",
    landmark: ru ? "Место" : "Landmark",
    access: ru ? "Доступ" : "Access",
    inGame: d.ui.game,
    notInGame: d.ui.notAvailable,
    showOnMap: ru ? "Показать на карте" : "Show on map",
    noneHere: ru
      ? "В сверенных списках за этим местом не записано отдельных предметов."
      : "The verified lists record no items under this place.",
    accessLabel: ru
      ? { explorable: "Свободное исследование", optional: "Необязательный мир", story: "Только по сюжету", unreachable: "Недоступен" }
      : { explorable: "Free exploration", optional: "Optional realm", story: "Story only", unreachable: "Not accessible" },
  };
}
