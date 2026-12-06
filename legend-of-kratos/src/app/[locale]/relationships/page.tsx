import { RelationGraph, type GraphView } from "@/components/relations/RelationGraph";
import { Note, PageHero } from "@/components/ui";
import { characterById } from "@/data/characters";
import { relationshipGraphs, relTypes } from "@/data/relationships";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Карта связей", en: "Relationship map" };
const lede = {
  ru: "Кто кому родня, союзник, враг и чья рука нанесла смертельный удар. Наведите на персонажа, чтобы увидеть его связи; нажмите, чтобы открыть профиль.",
  en: "Who is family, ally or enemy to whom, and whose hand struck the killing blow. Hover a character to see their ties; click to open the profile.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/relationships", title, lede);
}

export default async function RelationshipsPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const graphs: GraphView[] = relationshipGraphs.map((g) => ({
    id: g.id,
    title: tr(g.title, locale),
    width: g.width,
    height: g.height,
    nodes: g.nodes.map((n) => {
      const c = characterById[n.id];
      return { id: n.id, x: n.x, y: n.y, name: tr(c.name, locale), title: tr(c.title, locale), sigil: c.sigil };
    }),
    edges: g.edges.map((e) => ({ a: e.a, b: e.b, type: e.type, note: e.note ? tr(e.note, locale) : undefined })),
  }));

  return (
    <>
      <PageHero eyebrow={d.navGroups.archive} title={tr(title, locale)} lede={tr(lede, locale)} sigil="thread" tone="both">
        <Note>
          {ru
            ? "Связи показаны по играм. Где игра расходится с мифом (например, Кратос — сын Зевса), схема следует игре; мифологические версии — в профилях персонажей."
            : "Relationships follow the games. Where a game departs from myth (Kratos as a son of Zeus, for example), the map follows the game; the myth versions are in the character profiles."}
        </Note>
      </PageHero>
      <div className="container-wide py-12">
        <RelationGraph
          graphs={graphs}
          types={relTypes.map((t) => ({ id: t.id, name: tr(t.name, locale) }))}
          profileBase={href(locale, "/characters/")}
          labels={{
            era: d.ui.era,
            types: d.ui.type,
            hint: ru ? "Наведите или переведите фокус на персонажа, чтобы выделить его связи. Нажмите, чтобы открыть профиль." : "Hover or focus a character to highlight their ties. Click to open the profile.",
            open: d.ui.openProfile,
            relations: ru ? "Связи" : "Ties",
            list: ru ? "Все связи списком" : "All ties as a list",
            none: ru ? "Нет связей этого типа." : "No ties of this type.",
            showAll: ru ? "Показать все" : "Show all",
            dir: ru
              ? {
                  parent: ["Ребёнок", "Родитель"],
                  spouse: ["Брак", "Брак"],
                  sibling: ["Брат или сестра", "Брат или сестра"],
                  ally: ["Союз", "Союз"],
                  enemy: ["Вражда", "Вражда"],
                  killed: ["Убил(а)", "Погиб(ла) от руки"],
                }
              : {
                  parent: ["Child", "Parent"],
                  spouse: ["Married to", "Married to"],
                  sibling: ["Sibling", "Sibling"],
                  ally: ["Ally", "Ally"],
                  enemy: ["Enemy", "Enemy"],
                  killed: ["Killed", "Killed by"],
                },
          }}
        />
      </div>
    </>
  );
}
