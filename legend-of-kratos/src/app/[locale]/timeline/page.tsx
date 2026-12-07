import { PageHero } from "@/components/ui";
import { TimelineView, type TLChapter, type TLGame } from "@/components/timeline/TimelineView";
import { characterById } from "@/data/characters";
import { gameById, games } from "@/data/games";
import { chapters, eventById } from "@/data/history";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Хронология", en: "Timeline" };
const lede = {
  ru: "Все события саги в порядке сюжета, сгруппированные по главам. Фильтруйте по эпохе или игре и раскрывайте события, чтобы увидеть подробности.",
  en: "Every event of the saga in story order, grouped by chapter. Filter by era or game and expand events to read the details.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/timeline", title, lede);
}

export default async function TimelinePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const data: TLChapter[] = chapters.map((c) => ({
    id: c.id,
    era: c.era,
    title: tr(c.title, locale),
    subtitle: tr(c.subtitle, locale),
    events: c.events
      .map((id) => eventById[id])
      .filter(Boolean)
      .map((e) => ({
        id: e.id,
        era: e.era,
        game: e.game,
        gameLabel: `${gameById[e.game].short} · ${gameById[e.game].year}`,
        title: tr(e.title, locale),
        what: tr(e.what, locale),
        why: tr(e.why, locale),
        consequences: tr(e.consequences, locale),
        who: e.who.filter((w) => characterById[w]).map((w) => ({ id: w, name: tr(characterById[w].name, locale) })),
      })),
  }));
  const gs: TLGame[] = games.map((g) => ({
    id: g.id,
    title: g.title,
    short: g.short,
    year: g.year,
    chrono: g.chrono,
    era: g.era,
    platforms: g.platforms,
    summary: tr(g.summary, locale),
    official: g.official,
  }));
  return (
    <>
      <PageHero eyebrow={d.navGroups.story} title={tr(title, locale)} lede={tr(lede, locale)} sigil="sun" tone="both" />
      <div className="container-wide py-14">
        <TimelineView
          chapters={data}
          games={gs}
          profileBase={href(locale, "/characters/")}
          historyBase={href(locale, "/history")}
          labels={{
            all: d.ui.all,
            greek: d.ui.greek,
            norse: d.ui.norse,
            transition: d.ui.transition,
            era: d.ui.era,
            game: d.ui.game,
            games: d.ui.games,
            expandAll: ru ? "Раскрыть все" : "Expand all",
            collapseAll: ru ? "Свернуть все" : "Collapse all",
            expand: d.ui.expand,
            collapse: d.ui.collapse,
            why: d.ui.why,
            consequences: d.ui.consequences,
            who: d.ui.who,
            storyOrder: ru ? "По сюжету" : "Story order",
            releaseOrder: ru ? "По выходу" : "Release order",
            openHistory: ru ? "Читать в «Истории»" : "Read in History",
            none: d.ui.noResults,
            reset: d.ui.reset,
            official: d.ui.viewOfficial,
            chapter: d.ui.chapter,
          }}
        />
      </div>
    </>
  );
}
