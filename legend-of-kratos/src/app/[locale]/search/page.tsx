import { SearchPage } from "@/components/search/SearchPage";
import { PageHero } from "@/components/ui";
import { getDictionary } from "@/lib/dictionary";
import { tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Поиск по архиву", en: "Search the archive" };
const lede = {
  ru: "Персонажи, события, места Греции и Девяти миров, оружие, тайны и игры. Поиск понимает русские и английские названия.",
  en: "Characters, events, places in Greece and the Nine Realms, weapons, secrets and games. Search understands both English and Russian names.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/search", title, lede);
}

export default async function Search({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  return (
    <>
      <PageHero eyebrow={d.nav.search} title={tr(title, locale)} lede={tr(lede, locale)} sigil="eye" />
      <div className="container-read py-12">
        <SearchPage
          locale={locale}
          labels={{
            placeholder: d.ui.searchPlaceholder,
            all: d.ui.all,
            none: d.ui.noResults,
            hint: d.ui.searchHint,
            results: d.ui.results,
            loading: ru ? "Загрузка индекса…" : "Loading the index…",
            error: ru ? "Не удалось загрузить поисковый индекс. Обновите страницу." : "The search index could not be loaded. Please reload the page.",
            examples: ru ? "Например" : "Try",
          }}
        />
      </div>
    </>
  );
}
