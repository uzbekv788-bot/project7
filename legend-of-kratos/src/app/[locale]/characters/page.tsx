import { CharacterBrowser, type CharacterCard } from "@/components/characters/CharacterBrowser";
import { RecentlyViewed } from "@/components/client";
import { PageHero } from "@/components/ui";
import { characters } from "@/data/characters";
import { categoryLabel } from "@/data/labels";
import { portraitOf, smallSrc } from "@/data/media";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Персонажи", en: "Characters" };
const lede = {
  ru: "Боги, титаны, герои, чудовища и семья Кратоса. У каждого профиля две стороны: какой персонаж в God of War и каким его знает миф.",
  en: "Gods, titans, heroes, monsters and Kratos's family. Every profile has two sides: who the character is in God of War, and who the myth says they are.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/characters", title, lede);
}

export default async function CharactersPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const other = ru ? "en" : "ru";
  const items: CharacterCard[] = characters.map((c) => ({
    id: c.id,
    name: tr(c.name, locale),
    alt: `${tr(c.name, other)} ${c.official}`,
    title: tr(c.title, locale),
    era: c.era,
    category: c.category,
    categoryLabel: tr(categoryLabel[c.category], locale),
    major: c.major,
    sigil: c.sigil,
    outcome: c.outcomes[0] && c.id !== "kratos" ? d.outcomes[c.outcomes.find((o) => o !== "family") ?? c.outcomes[0]] : undefined,
    games: c.games.length,
    href: href(locale, `/characters/${c.id}`),
    portrait: (() => {
      const p = portraitOf(c.id);
      return p ? { src: smallSrc(p.src), focus: p.focus } : undefined;
    })(),
  }));
  const major = characters.filter((c) => c.major).length;

  return (
    <>
      <PageHero eyebrow={d.navGroups.archive} title={tr(title, locale)} lede={tr(lede, locale)} sigil="omega" tone="both">
        <p className="font-sans text-sm text-marble-dim">
          {ru
            ? `${characters.length} профилей: ${major} подробных и ${characters.length - major} кратких.`
            : `${characters.length} profiles: ${major} in full and ${characters.length - major} in brief.`}
        </p>
      </PageHero>
      <div className="container-wide py-12">
        <RecentlyViewed locale={locale} title={d.ui.recentlyViewed} basePath={href(locale, "/characters/")} />
        <div className="mt-8">
          <CharacterBrowser
            items={items}
            labels={{
              locale,
              all: d.ui.all,
              greek: d.ui.greek,
              norse: d.ui.norse,
              major: ru ? "Подробные профили" : "Full profiles",
              minor: ru ? "Краткие профили" : "Brief profiles",
              search: ru ? "Найти по имени…" : "Find by name…",
              results: d.ui.results,
              none: d.ui.noResults,
              reset: d.ui.reset,
              era: d.ui.era,
              type: d.ui.type,
              profile: d.ui.openProfile,
              games: d.ui.games,
            }}
          />
        </div>
      </div>
    </>
  );
}
