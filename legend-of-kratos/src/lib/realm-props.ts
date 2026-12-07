import type { CollectibleInfo, MapLoc, RealmInfo } from "@/components/realms/RealmMap";
import { characterById } from "@/data/characters";
import { eventById } from "@/data/history";
import { mediaFor } from "@/data/media";
import { collectibles, locations, realmById } from "@/data/norse-map";
import { type Locale, tr } from "./i18n";

/** Everything the interactive realm map needs for one realm, in one language. */
export function realmMapData(id: string, locale: Locale): { realm: RealmInfo; locs: MapLoc[] } {
  const r = realmById[id];
  const realm: RealmInfo = {
    id: r.id,
    name: tr(r.name, locale),
    norse: r.norse,
    kind: tr(r.kind, locale),
    myth: tr(r.myth, locale),
    description: Object.fromEntries(Object.entries(r.description).map(([g, v]) => [g, tr(v, locale)])),
    access: r.access,
    limits: { gow2018: tr(r.limits.gow2018, locale), ragnarok: tr(r.limits.ragnarok, locale) },
    tone: r.tone,
    realmCounts: (r.realmCounts ?? {}) as RealmInfo["realmCounts"],
    events: r.events.filter((e) => eventById[e]).map((e) => ({ id: e, title: tr(eventById[e].title, locale) })),
    images: mediaFor({ location: r.id }),
  };
  const locs: MapLoc[] = locations
    .filter((l) => l.realm === id)
    .map((l) => ({
      id: l.id,
      name: tr(l.name, locale),
      official: l.official,
      games: l.games,
      x: l.x,
      y: l.y,
      kind: l.kind,
      description: tr(l.description, locale),
      detail: Object.fromEntries(Object.entries(l.detail ?? {}).map(([g, v]) => [g, tr(v, locale)])),
      events: (l.events ?? []).filter((e) => eventById[e]).map((e) => ({ id: e, title: tr(eventById[e].title, locale) })),
      characters: (l.characters ?? []).filter((c) => characterById[c]).map((c) => ({ id: c, name: tr(characterById[c].name, locale) })),
      enemies: (l.enemies ?? []).map((e) => tr(e, locale)),
      facts: (l.facts ?? []).map((f) => tr(f, locale)),
      connections: l.connections,
      counts: (l.counts ?? {}) as MapLoc["counts"],
      valkyrie: l.valkyrie,
      images: mediaFor({ location: l.id }),
    }));
  return { realm, locs };
}

export function collectibleData(locale: Locale): CollectibleInfo[] {
  return collectibles.map((c) => ({
    key: c.key,
    name: { gow2018: tr(c.name.gow2018, locale), ragnarok: tr(c.name.ragnarok, locale) },
    total: c.total,
    perRegion: c.perRegion,
    note: Object.fromEntries(Object.entries(c.note ?? {}).map(([g, v]) => [g, tr(v, locale)])),
  }));
}
