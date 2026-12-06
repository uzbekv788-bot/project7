import { RealmSelect, type RealmCard } from "@/components/realms/RealmSelect";
import { Note, PageHero, SectionTitle } from "@/components/ui";
import { collectibles, locationsFor, realms } from "@/data/norse-map";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";
import { realmMapLabels } from "@/lib/realm-labels";

const title = { ru: "Девять миров", en: "The Nine Realms" };
const lede = {
  ru: "Схемы миров God of War (2018) и Ragnarök: регионы и места, их связи, события и персонажи, ограничения доступа и сверенные количества коллекционных предметов.",
  en: "Schematics of the realms of God of War (2018) and Ragnarök: regions and places, how they connect, events and characters, access limits and verified collectible counts.",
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
      <PageHero eyebrow={d.navGroups.worlds} title={tr(title, locale)} lede={tr(lede, locale)} sigil="tree" tone="norse">
        <Note tone="frost">
          {ru
            ? "Это фанатские схемы, а не копии игровых карт: положение мест упрощено. Коллекционные предметы не отмечены точками — мы не можем проверить их координаты, поэтому даём сверенные количества по регионам. Данные не претендуют на полноту."
            : "These are fan-made schematics, not copies of the in-game maps: positions are simplified. Collectibles are not plotted as points, because we cannot verify their coordinates; instead we give verified counts per region. The data does not claim to be complete."}
        </Note>
      </PageHero>
      <div className="container-wide py-12">
        <RealmSelect
          realms={cards}
          labels={{
            game2018: ml.game2018,
            ragnarok: ml.gameRagnarok,
            places: d.ui.locations,
            access: ml.accessLabel,
            open: d.ui.open,
            diagram: ru ? "Схема Иггдрасиля и девяти миров" : "Diagram of Yggdrasil and the nine realms",
            legend: d.ui.game,
            schematic: ru
              ? "Схема по мотивам мифа: расположение миров условно и не повторяет игровой интерфейс."
              : "A diagram inspired by the myth: the arrangement of the realms is symbolic and does not copy the game's interface.",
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
