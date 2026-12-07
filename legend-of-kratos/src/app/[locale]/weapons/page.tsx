import { PageHero, SectionTitle } from "@/components/ui";
import { WeaponMuseum, type WeaponView } from "@/components/weapons/WeaponMuseum";
import { characterById } from "@/data/characters";
import { gameById } from "@/data/games";
import { mediaFor } from "@/data/media";
import { relics, weapons } from "@/data/weapons";
import { getDictionary } from "@/lib/dictionary";
import { href, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

const title = { ru: "Оружие", en: "Weapons" };
const lede = {
  ru: "Клинки, топор, копьё, меч, щит и ярость — история, происхождение, владельцы и роль каждого оружия в жизни Кратоса. Клинки Хаоса можно осмотреть в 3D.",
  en: "Blades, axe, spear, sword, shield and rage: the history, origin, owners and role of each weapon in Kratos's life. The Blades of Chaos can be inspected in 3D.",
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = await resolveLocale(params);
  return pageMeta(l, "/weapons", title, lede);
}

export default async function WeaponsPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const eraLabel = (e: string) => (e === "both" ? (ru ? "Обе эпохи" : "Both eras") : d.ui[e as "greek" | "norse"]);
  const data: WeaponView[] = weapons.map((w) => ({
    id: w.id,
    name: tr(w.name, locale),
    official: w.official,
    era: w.era,
    eraLabel: eraLabel(w.era),
    images: mediaFor({ weapon: w.id }),
    tagline: tr(w.tagline, locale),
    history: tr(w.history, locale),
    origin: tr(w.origin, locale),
    owners: tr(w.owners, locale),
    appearance: tr(w.appearance, locale),
    abilities: w.abilities.map((a) => tr(a, locale)),
    battles: w.battles.map((a) => tr(a, locale)),
    games: w.games.map((g) => ({ id: g, label: gameById[g].short })),
    relation: tr(w.relation, locale),
    characters: w.characters.filter((c) => characterById[c]).map((c) => ({ id: c, name: tr(characterById[c].name, locale) })),
  }));

  return (
    <>
      <PageHero eyebrow={d.navGroups.museum} title={tr(title, locale)} lede={tr(lede, locale)} sigil="chain" tone="both" />
      <div className="container-wide py-12">
        <WeaponMuseum
          weapons={data}
          profileBase={href(locale, "/characters/")}
          timelineBase={href(locale, "/timeline")}
          locale={locale}
          labels={{
            history: d.ui.history,
            origin: d.ui.origin,
            owners: d.ui.previousOwners,
            appearance: d.ui.appearance,
            abilities: d.ui.abilities,
            battles: d.ui.importantBattles,
            games: d.ui.games,
            relation: d.ui.relationToKratos,
            characters: d.ui.relatedCharacters,
            viewerNote: d.ui.viewerNote,
            drag: d.ui.dragToRotate,
            noWebgl: ru
              ? "Ваш браузер не поддерживает WebGL, поэтому 3D-модель не показана. Описание оружия доступно полностью."
              : "Your browser does not support WebGL, so the 3D model is not shown. The full description is still available.",
            select: ru ? "Выбор оружия" : "Choose a weapon",
            loading: ru ? "Загрузка 3D-модели" : "Loading the 3D model",
            modelFailed: ru ? "3D-модель не удалось загрузить. Обновите страницу." : "The 3D model could not be loaded. Please reload the page.",
            modelCredit: ru ? "3D-модель:" : "3D model:",
            images: ru ? "Кадры из игр" : "From the games",
          }}
        />

        <section className="mt-28" aria-labelledby="relics-t">
          <SectionTitle
            eyebrow={ru ? "Арсенал" : "Arsenal"}
            title={ru ? "Другое оружие и реликвии" : "Other weapons and relics"}
            id="relics-t"
            lede={ru ? "Предметы, которые Кратос получал, отнимал или использовал по ходу саги." : "Items Kratos received, took or used over the course of the saga."}
          />
          <ul className="grid gap-px overflow-hidden border border-gold/10 bg-gold/10 sm:grid-cols-2 lg:grid-cols-3">
            {relics.map((r) => (
              <li key={r.id} id={`relic-${r.id}`} className="scroll-mt-28 bg-obsidian p-5">
                <h3 className="font-display text-xl text-marble">{tr(r.name, locale)}</h3>
                <p className="mt-1 text-[0.95rem] text-marble-dim">{tr(r.note, locale)}</p>
                <p className="mt-3 font-sans text-[0.7rem] text-gold">{r.games.map((g) => gameById[g].short).join(" · ")}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
