import { characters } from "@/data/characters";
import { events } from "@/data/history";
import { games } from "@/data/games";
import { greekPlaces } from "@/data/greek-places";
import { locations, realms } from "@/data/norse-map";
import { secrets } from "@/data/secrets";
import { relics, weapons } from "@/data/weapons";
import { getDictionary } from "./dictionary";
import { href, type Locale, tr } from "./i18n";
import { navGroups } from "./site";
import type { SearchEntry } from "./search";

const other = (l: Locale): Locale => (l === "ru" ? "en" : "ru");

/** Names of the given characters in both languages, so "Athena" also finds her events and places. */
function names(ids: string[] | undefined): string {
  return (ids ?? [])
    .map((id) => characters.find((c) => c.id === id))
    .filter(Boolean)
    .map((c) => `${c!.name.ru} ${c!.name.en}`)
    .join(" ");
}

export function buildSearchIndex(locale: Locale): SearchEntry[] {
  const d = getDictionary(locale);
  const o = other(locale);
  const out: SearchEntry[] = [];

  for (const g of navGroups)
    for (const i of g.items)
      out.push({ k: "page", t: d.nav[i.key], s: d.navGroups[g.key], h: href(locale, i.path), w: getDictionary(o).nav[i.key] });

  for (const c of characters)
    out.push({
      k: "character",
      t: tr(c.name, locale),
      s: tr(c.title, locale),
      h: href(locale, `/characters/${c.id}`),
      w: `${tr(c.name, o)} ${c.official}`,
    });

  for (const e of events)
    out.push({
      k: "event",
      t: tr(e.title, locale),
      s: games.find((g) => g.id === e.game)?.short ?? "",
      h: href(locale, `/history#${e.id}`),
      w: `${tr(e.title, o)} ${names(e.who)}`,
    });

  for (const r of realms)
    out.push({ k: "realm", t: tr(r.name, locale), s: tr(r.kind, locale), h: href(locale, `/realms/${r.id}`), w: `${tr(r.name, o)} ${r.norse}` });

  for (const l of locations) {
    const realm = realms.find((r) => r.id === l.realm);
    out.push({
      k: "location",
      t: tr(l.name, locale),
      s: realm ? tr(realm.name, locale) : "",
      h: `${href(locale, `/realms/${l.realm}`)}?loc=${l.id}`,
      w: `${tr(l.name, o)} ${l.official}`,
    });
  }

  for (const p of greekPlaces)
    out.push({ k: "place", t: tr(p.name, locale), s: d.nav.greece, h: href(locale, `/greece#${p.id}`), w: `${tr(p.name, o)} ${names(p.characters)}` });

  for (const w of weapons)
    out.push({ k: "weapon", t: tr(w.name, locale), s: tr(w.tagline, locale), h: `${href(locale, "/weapons")}?w=${w.id}`, w: `${tr(w.name, o)} ${w.official}` });
  for (const r of relics)
    out.push({ k: "weapon", t: tr(r.name, locale), s: tr(r.note, locale), h: href(locale, `/weapons#relic-${r.id}`), w: tr(r.name, o) });

  for (const s of secrets)
    out.push({ k: "secret", t: tr(s.title, locale), s: d.nav.secrets, h: href(locale, `/secrets#${s.id}`), w: `${tr(s.title, o)} ${names(s.characters)}` });

  for (const g of games)
    out.push({ k: "game", t: g.title, s: `${g.year} · ${g.platforms}`, h: `${href(locale, "/timeline")}?game=${g.id}`, w: g.short });

  return out;
}
