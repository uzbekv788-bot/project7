import { FamilyTree, type FamNode } from "@/components/family/FamilyTree";
import { Note, PageHero } from "@/components/ui";
import { characterById } from "@/data/characters";
import { familyTree } from "@/data/relationships";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Семейное древо", en: "Family tree" };
const lede = {
  ru: "Две семьи одного человека: от Геи и Кроноса до Атрея. Кровное родство, браки и братские узы показаны разными линиями.",
  en: "Two families of one man, from Gaia and Cronos down to Atreus. Blood ties, marriages and siblings are drawn as different lines.",
};

const mythDiffs = [
  {
    ru: "Кратос в мифе — сын титана Палланта и Стикс, олицетворение силы, а не сын Зевса. Родство с Зевсом придумано игрой.",
    en: "In myth Kratos is a son of the Titan Pallas and Styx, the personification of strength, not a son of Zeus. The link to Zeus is the game's invention.",
  },
  {
    ru: "Афина в мифе рождается из головы Зевса, а Арес — сын Зевса и Геры. Гермес — сын Майи, Геракл — сын смертной Алкмены.",
    en: "In myth Athena springs from Zeus's head, and Ares is the son of Zeus and Hera. Hermes is the son of Maia, Heracles of the mortal Alcmene.",
  },
  {
    ru: "Каллисто в мифе — нимфа, превращённая в медведицу; в игре это смертная мать Кратоса и Деймоса.",
    en: "In myth Callisto is a nymph turned into a bear; in the game she is the mortal mother of Kratos and Deimos.",
  },
  {
    ru: "Жена Одина и мать Бальдра в эддах — Фригг. Игра объединяет её с Фрейей, а Фрейр и Фрейя в мифе — дети Ньёрда.",
    en: "In the Eddas Odin's wife and Baldur's mother is Frigg. The game merges her with Freya; in myth Freyr and Freya are children of Njörðr.",
  },
  {
    ru: "Локи в мифе — сын великана Фарбаути и Лаувейи. В игре Лаувейя (Фэй) — мать Атрея, а отец — Кратос.",
    en: "In myth Loki is the son of the giant Fárbauti and Laufey. In the game Laufey (Faye) is Atreus's mother and Kratos his father.",
  },
  {
    ru: "Мать Тора в эддах — великанша Ёрд, а Труд — дочь Тора и Сиф, как и в игре.",
    en: "In the Eddas Thor's mother is the giantess Jörð, and Þrúðr is the daughter of Thor and Sif, as in the game.",
  },
];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/family", title, lede);
}

export default async function FamilyPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const nodes: FamNode[] = familyTree.nodes.map((n) => {
    const c = characterById[n.id];
    return {
      id: n.id,
      x: n.x,
      y: n.y,
      era: n.era,
      name: c ? tr(c.name, locale) : tr(n.label, locale),
      title: c ? tr(c.title, locale) : undefined,
      profile: Boolean(c),
    };
  });

  return (
    <>
      <PageHero eyebrow={d.navGroups.archive} title={tr(title, locale)} lede={tr(lede, locale)} sigil="tree" tone="both">
        <Note>
          {ru
            ? "Древо следует играм. Многие связи в God of War отличаются от мифов — различия перечислены под схемой."
            : "The tree follows the games. Many ties in God of War differ from myth; the differences are listed below the chart."}
        </Note>
      </PageHero>
      <div className="container-wide py-12">
        <FamilyTree
          width={familyTree.width}
          height={familyTree.height}
          nodes={nodes}
          edges={familyTree.edges.map((e) => ({ from: e.from, to: e.to, link: e.link, note: e.note ? tr(e.note, locale) : undefined }))}
          profileBase={href(locale, "/characters/")}
          labels={{
            title: tr(title, locale),
            open: d.ui.openProfile,
            noProfile: ru ? "Без отдельного профиля" : "No separate profile",
            greek: d.ui.greek,
            norse: d.ui.norse,
            legend: ru
              ? { blood: "Кровное родство (родитель → ребёнок)", marriage: "Брак", sibling: "Брат и сестра" }
              : { blood: "Blood (parent → child)", marriage: "Marriage", sibling: "Siblings" },
            notes: ru ? "Пояснения к линиям" : "Notes on the lines",
            hint: ru ? "Наведите на имя, чтобы выделить его родословную. Нажмите, чтобы открыть профиль." : "Hover a name to highlight its bloodline. Click to open the profile.",
          }}
        />

        <section aria-labelledby="myth-diff" className="mt-16 grid gap-8 lg:grid-cols-[18rem_1fr]">
          <div>
            <p className="eyebrow">{d.ui.mythVersion}</p>
            <h2 id="myth-diff" className="mt-3 font-display text-3xl text-marble">
              {ru ? "Игра и миф расходятся" : "Where game and myth part ways"}
            </h2>
          </div>
          <ul className="grid gap-4 md:grid-cols-2">
            {mythDiffs.map((m, i) => (
              <li key={i} className="border-l-2 border-parchment/40 bg-basalt/60 px-5 py-4 text-[0.97rem] leading-relaxed text-marble-dim">
                {tr(m, locale)}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
