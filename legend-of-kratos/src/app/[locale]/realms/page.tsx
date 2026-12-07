import { RealmAtlas } from "@/components/realms/RealmAtlas";
import type { RealmCard } from "@/components/realms/RealmSelect";
import { PageHero, SectionTitle } from "@/components/ui";
import { collectibles, locationsFor, realms } from "@/data/norse-map";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";
import { realmMapLabels } from "@/lib/realm-labels";
import { collectibleData, realmMapData } from "@/lib/realm-props";

const title = { ru: "Девять миров", en: "The Nine Realms" };
const lede = {
  ru: "Интерактивный атлас God of War (2018) и Ragnarök: выберите мир на Древе или во вкладках — карта откроется ниже. Масштаб, перемещение, регионы, пути между ними, события, персонажи и коллекционные предметы.",
  en: "An interactive atlas of God of War (2018) and Ragnarök: pick a realm on the World Tree or in the tabs and its map opens below. Zoom, pan, regions, the routes between them, events, characters and collectibles.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/realms", title, lede);
}

export default async function RealmsPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const ml = realmMapLabels(locale);
  const cards: RealmCard[] = realms.map((r) => ({
    id: r.id,
    name: tr(r.name, locale),
    norse: r.norse,
    kind: tr(r.kind, locale),
    description: Object.fromEntries(Object.entries(r.description).map(([g, v]) => [g, tr(v, locale)])),
    access: r.access,
    count: { gow2018: locationsFor(r.id, "gow2018").length, ragnarok: locationsFor(r.id, "ragnarok").length },
    tone: r.tone,
    href: href(locale, `/realms/${r.id}`),
  }));

  return (
    <>
      <PageHero eyebrow={d.navGroups.worlds} title={tr(title, locale)} lede={tr(lede, locale)} sigil="tree" tone="norse" />
      <div className="container-wide py-12">
        <RealmAtlas
          cards={cards}
          entries={realms.map((r) => ({ ...realmMapData(r.id, locale), href: href(locale, `/realms/${r.id}`) }))}
          collectibles={collectibleData(locale)}
          mapLabels={ml}
          locale={locale}
          basePath={{ history: href(locale, "/history"), characters: href(locale, "/characters/") }}
          labels={{
            atlas: ru ? "Атлас девяти миров" : "Atlas of the Nine Realms",
            atlasLede: ru
              ? "Колесо мыши или щипок — масштаб, перетаскивание — перемещение. Нажмите на регион, чтобы узнать о нём больше."
              : "Use the wheel or pinch to zoom and drag to pan. Select a region to learn more about it.",
            openPage: ru ? "Страница мира" : "Realm page",
            realms: ru ? "Миры" : "Realms",
          }}
          selectLabels={{
            game2018: ml.game2018,
            ragnarok: ml.gameRagnarok,
            places: d.ui.locations,
            access: ml.accessLabel,
            open: d.ui.open,
            diagram: ru ? "Схема Иггдрасиля и девяти миров" : "Diagram of Yggdrasil and the nine realms",
            legend: d.ui.game,
            schematic: ru
              ? "Древо миров по мотивам мифа: нажмите на мир, чтобы открыть его карту в атласе."
              : "The World Tree after the myth: select a realm to open its map in the atlas.",
          }}
        />

        <section className="mt-24" aria-labelledby="col-t">
          <SectionTitle eyebrow={d.ui.collectibles} title={ru ? "Коллекционные предметы: итоги" : "Collectibles: totals"} id="col-t" />
          <div className="overflow-x-auto border border-frost/15">
            <table className="w-full min-w-[640px] border-collapse font-sans text-sm">
              <thead>
                <tr className="bg-basalt text-left">
                  <th scope="col" className="label px-4 py-3 text-[0.64rem] text-ash">
                    {d.ui.type}
                  </th>
                  <th scope="col" className="label px-4 py-3 text-[0.64rem] text-ash">
                    God of War (2018)
                  </th>
                  <th scope="col" className="label px-4 py-3 text-[0.64rem] text-ash">
                    Ragnarök
                  </th>
                </tr>
              </thead>
              <tbody>
                {collectibles.map((c) => (
                  <tr key={c.key} className="border-t border-frost/10 align-top">
                    <th scope="row" className="px-4 py-3 text-left font-display text-lg font-normal text-marble">
                      {tr(c.name.gow2018, locale)}
                      {tr(c.name.ragnarok, locale) !== tr(c.name.gow2018, locale) && <span className="block font-sans text-xs text-ash">Ragnarök: {tr(c.name.ragnarok, locale)}</span>}
                    </th>
                    {(["gow2018", "ragnarok"] as const).map((g) => (
                      <td key={g} className="px-4 py-3">
                        {c.total[g] === null ? (
                          <span className="text-ash">—</span>
                        ) : (
                          <>
                            <span className="text-lg font-bold text-gold-bright">{c.total[g]}</span>
                            <span className="ml-2 text-xs text-ash">{c.perRegion[g] ? (ru ? "по регионам ✓" : "per region ✓") : ru ? "только итог" : "total only"}</span>
                          </>
                        )}
                        {c.note?.[g] && <p className="mt-1 max-w-xs text-xs text-marble-dim">{tr(c.note[g], locale)}</p>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-3xl font-sans text-xs leading-relaxed text-ash">
            {ru
              ? "Количества сверены по региональным спискам сообществ игроков (PowerPyx) так, чтобы сумма по регионам совпадала с итогом игры. Где совпадения нет, мы показываем только общий итог."
              : "Counts are cross-checked against community regional checklists (PowerPyx) so that the per-region numbers add up to the game total. Where they do not, we show only the total."}
          </p>
        </section>
      </div>
    </>
  );
}
