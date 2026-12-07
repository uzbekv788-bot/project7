import { BattleArchive, type BattleCard } from "@/components/battles/BattleArchive";
import { Note, PageHero } from "@/components/ui";
import { battleGroups, battles } from "@/data/characters";
import { gameById } from "@/data/games";
import { mediaFor, portraitOf, smallSrc } from "@/data/media";
import { battleGroupLabel } from "@/data/labels";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Архив битв", en: "Battle Archive" };
const lede = {
  ru: "Все противники Кратоса — от Гидры до Одина. Исход каждой встречи указан так, как его показывает игра: убит, побеждён, бой без гибели или встреча без боя.",
  en: "Every opponent of Kratos, from the Hydra to Odin. The outcome of each meeting is given as the game shows it: killed, defeated, fought without a death, or met without a fight.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/battles", title, lede);
}

/** The opponent's official portrait, else an official frame from the games that shows them. */
function battleImage(id: string): { src: string; focus?: string } | undefined {
  const p = portraitOf(id);
  if (p) return { src: smallSrc(p.src), focus: p.focus };
  const scene = mediaFor({ character: id })[0];
  return scene ? { src: smallSrc(scene.src), focus: scene.focus } : undefined;
}

/** First sentence of a text, for compact cards. */
function firstSentence(s: string) {
  const m = s.match(/^.+?[.!?](\s|$)/);
  return (m ? m[0] : s).trim();
}

export default async function BattlesPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const items: BattleCard[] = battles
    .map((c) => {
      const e = c.encounter!;
      return {
        id: c.id,
        group: e.group,
        name: tr(c.name, locale),
        title: tr(c.title, locale),
        sigil: c.sigil,
        image: battleImage(c.id),
        era: c.era,
        outcome: e.outcome,
        outcomeLabel: d.outcomes[e.outcome],
        game: gameById[e.game].short,
        gameYear: gameById[e.game].year,
        myth: c.myth ? firstSentence(tr(c.myth, locale)) : "",
        role: c.role ? tr(c.role, locale) : tr(c.intro, locale),
        why: tr(e.why, locale),
        result: `${tr(e.what, locale)} ${tr(e.consequences, locale)}`,
        href: href(locale, `/characters/${c.id}`),
      };
    })
    .sort((a, b) => gameById[battles.find((x) => x.id === a.id)!.encounter!.game].chrono - gameById[battles.find((x) => x.id === b.id)!.encounter!.game].chrono);

  return (
    <>
      <PageHero eyebrow={d.navGroups.archive} title={tr(title, locale)} lede={tr(lede, locale)} sigil="skull" tone="both">
        <Note>
          {ru
            ? "Исходы не додумываются. «Побеждён» — Кратос одолел противника, но игра не показывает его гибель. «Бой без гибели» — схватка без победителя или прерванная схватка."
            : "Outcomes are never guessed. 'Defeated' means Kratos overcame the opponent but the game does not show a death. 'Fought, not killed' means a fight without a winner, or one that was cut short."}
        </Note>
      </PageHero>
      <div className="container-wide py-12">
        <BattleArchive
          locale={locale}
          items={items}
          groups={battleGroups.map((g) => ({ id: g, name: tr(battleGroupLabel[g].name, locale), blurb: tr(battleGroupLabel[g].blurb, locale) }))}
          labels={{
            all: d.ui.all,
            outcome: d.ui.outcome,
            outcomes: d.outcomes,
            opponent: d.ui.opponent,
            myth: d.ui.mythBackground,
            role: d.ui.roleInGame,
            why: d.ui.whyMet,
            result: d.ui.result,
            profile: d.ui.openProfile,
            none: d.ui.noResults,
            count: ru ? "Противников" : "Opponents",
          }}
        />
      </div>
    </>
  );
}
