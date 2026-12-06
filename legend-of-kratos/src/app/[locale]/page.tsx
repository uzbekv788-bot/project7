import Link from "next/link";
import type { Metadata } from "next";
import { HomeHero } from "@/components/home/HomeHero";
import { Reveal } from "@/components/client";
import { Medallion, Sigil } from "@/components/Sigil";
import { SectionTitle } from "@/components/ui";
import { characters } from "@/data/characters";
import { chapters, events } from "@/data/history";
import { greekPlaces } from "@/data/greek-places";
import { locations, realms } from "@/data/norse-map";
import { secrets } from "@/data/secrets";
import { weapons } from "@/data/weapons";
import { getDictionary } from "@/lib/dictionary";
import { href, isLocale, type L, type Locale, tr } from "@/lib/i18n";
import type { SigilKey } from "@/data/types";
import type { NavKey } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const l: Locale = isLocale(locale) ? locale : "ru";
  return { alternates: { canonical: `/${l}/`, languages: { ru: "/ru/", en: "/en/" } } };
}

const t = {
  eyebrow: { ru: "Неофициальная энциклопедия саги", en: "An unofficial encyclopedia of the saga" },
  intro: [
    { ru: "Спарта", en: "Sparta" },
    { ru: "Олимп", en: "Olympus" },
    { ru: "Девять миров", en: "The Nine Realms" },
  ],
  secondary: { ru: "Читать историю", en: "Read the story" },
  scroll: { ru: "Листайте", en: "Scroll" },
  erasEyebrow: { ru: "Две эпохи — одна жизнь", en: "Two eras, one life" },
  erasTitle: { ru: "Из пепла Спарты — в снега Мидгарда", en: "From the ashes of Sparta to the snows of Midgard" },
  erasLede: {
    ru: "Сага о Кратосе делится на две эпохи. В Греции он мстит богам и разрушает Олимп. На Севере он пытается стать другим — отцом, учителем и, наконец, тем, кого не боятся.",
    en: "The saga of Kratos falls into two eras. In Greece he takes revenge on the gods and destroys Olympus. In the North he tries to become someone else: a father, a teacher and, at last, someone who is not feared.",
  },
  greekCard: {
    title: { ru: "Греческая эпоха", en: "The Greek era" },
    body: {
      ru: "Сделка с Аресом, гибель семьи, десять лет службы, трон бога войны, предательство Зевса и падение Олимпа.",
      en: "The pact with Ares, the death of his family, ten years of service, the throne of the god of war, Zeus's betrayal and the fall of Olympus.",
    },
  },
  norseCard: {
    title: { ru: "Скандинавская эпоха", en: "The Norse era" },
    body: {
      ru: "Прах Фэй, путешествие с Атреем, Бальдр, Фимбулвинтер, Один и Рагнарёк — и новая роль Кратоса в мире, который выжил.",
      en: "Faye's ashes, the journey with Atreus, Baldur, Fimbulwinter, Odin and Ragnarök, and a new role for Kratos in a world that survived.",
    },
  },
  pathEyebrow: { ru: "Путь", en: "The path" },
  pathTitle: { ru: "Главы жизни", en: "Chapters of a life" },
  archiveEyebrow: { ru: "Архив", en: "The archive" },
  archiveTitle: { ru: "Исследуйте музей", en: "Explore the museum" },
  methodEyebrow: { ru: "Принципы", en: "Principles" },
  methodTitle: { ru: "Как устроен этот архив", en: "How this archive works" },
};

const method: { icon: SigilKey; title: L; body: L }[] = [
  {
    icon: "eye",
    title: { ru: "Канон отдельно от теорий", en: "Canon apart from theories" },
    body: {
      ru: "Каждая тайна помечена: факт из игры, слова разработчиков, отсылка к мифу или фанатская теория. Мы не выдумываем событий.",
      en: "Every secret is labelled: a fact from the game, the developers' words, a mythological reference or a fan theory. We do not invent events.",
    },
  },
  {
    icon: "scythe",
    title: { ru: "Игра отдельно от мифа", en: "Game apart from myth" },
    body: {
      ru: "У персонажей и мест две версии: как в God of War и как в античных и скандинавских источниках.",
      en: "Characters and places have two versions: as in God of War and as in the ancient Greek and Norse sources.",
    },
  },
  {
    icon: "tree",
    title: { ru: "Честные карты", en: "Honest maps" },
    body: {
      ru: "Карты миров — фанатские схемы, а не копии игровых карт. Коллекционные предметы указаны сверенными количествами, без выдуманных координат.",
      en: "The realm maps are fan-made schematics, not copies of the game maps. Collectibles are given as verified counts, never invented coordinates.",
    },
  },
  {
    icon: "rune",
    title: { ru: "Честные изображения", en: "Honest images" },
    body: {
      ru: "Мы не публикуем скриншоты игр и не подменяем их сгенерированными картинками. Мифы иллюстрируют картины и фото в общественном достоянии.",
      en: "We do not publish game screenshots or replace them with generated pictures. The myths are illustrated with public-domain paintings and photos.",
    },
  },
];

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ru";
  const d = getDictionary(locale);

  const archive: { key: NavKey; path: string; icon: SigilKey; count?: number; countLabel?: L }[] = [
    { key: "characters", path: "/characters", icon: "omega", count: characters.length, countLabel: { ru: "профилей", en: "profiles" } },
    { key: "realms", path: "/realms", icon: "tree", count: locations.length, countLabel: { ru: "мест в 9 мирах", en: "places in 9 realms" } },
    { key: "history", path: "/history", icon: "scythe", count: events.length, countLabel: { ru: "событий", en: "events" } },
    { key: "battles", path: "/battles", icon: "skull", count: characters.filter((c) => c.encounter).length, countLabel: { ru: "противников", en: "opponents" } },
    { key: "weapons", path: "/weapons", icon: "chain", count: weapons.length, countLabel: { ru: "оружий в 3D", en: "weapons in 3D" } },
    { key: "greece", path: "/greece", icon: "lightning", count: greekPlaces.length, countLabel: { ru: "мест Греции", en: "Greek places" } },
    { key: "relationships", path: "/relationships", icon: "thread" },
    { key: "family", path: "/family", icon: "pomegranate" },
    { key: "secrets", path: "/secrets", icon: "eye", count: secrets.length, countLabel: { ru: "тайн с пометками", en: "labelled secrets" } },
    { key: "gallery", path: "/gallery", icon: "owl" },
    { key: "compare", path: "/compare", icon: "spartan" },
    { key: "timeline", path: "/timeline", icon: "sun" },
  ];

  return (
    <>
      <HomeHero
        copy={{
          eyebrow: tr(t.eyebrow, locale),
          title: d.siteNameUpper,
          tagline: d.tagline,
          intro: t.intro.map((i) => tr(i, locale)),
          enter: d.ui.enter,
          enterHref: href(locale, "/saga"),
          secondary: tr(t.secondary, locale),
          secondaryHref: href(locale, "/history"),
          loading: d.ui.loading,
          loaded: d.ui.loaded,
          skip: d.ui.skipIntro,
          scroll: tr(t.scroll, locale),
        }}
      />

      {/* Two eras */}
      <section id="home-intro" className="container-wide scroll-mt-24 py-28" aria-labelledby="eras-title">
        <Reveal>
          <SectionTitle eyebrow={tr(t.erasEyebrow, locale)} title={tr(t.erasTitle, locale)} id="eras-title" lede={tr(t.erasLede, locale)} />
        </Reveal>
        <div className="grid gap-6 lg:grid-cols-2">
          {(
            [
              ["greek", t.greekCard, "#born-in-sparta", "lightning"],
              ["norse", t.norseCard, "#ashes", "tree"],
            ] as const
          ).map(([era, card, anchor, icon], i) => (
            <Reveal key={era} delay={i * 120}>
              <Link
                href={href(locale, `/history${anchor}`)}
                className={`lift group relative block min-h-[22rem] overflow-hidden border p-8 sm:p-10 ${
                  era === "greek" ? "panel" : "panel-frost"
                }`}
              >
                <div
                  aria-hidden
                  className="absolute inset-0 opacity-70 transition-opacity duration-700 group-hover:opacity-100"
                  style={{
                    background:
                      era === "greek"
                        ? "radial-gradient(80% 70% at 100% 100%, rgba(224,112,42,.22), transparent 60%), radial-gradient(60% 60% at 0% 0%, rgba(142,27,27,.25), transparent 60%)"
                        : "radial-gradient(80% 70% at 100% 100%, rgba(156,195,213,.18), transparent 60%), radial-gradient(60% 60% at 0% 0%, rgba(127,178,165,.12), transparent 60%)",
                  }}
                />
                <Sigil
                  name={icon}
                  size={220}
                  className={`absolute -bottom-8 -right-6 opacity-10 transition-transform duration-700 group-hover:scale-105 ${era === "greek" ? "text-ember" : "text-frost"}`}
                />
                <div className="relative">
                  <p lang={era === "greek" ? "grc" : "non"} className={`eyebrow ${era === "norse" ? "font-runic !text-frost" : ""}`}>{era === "greek" ? "Ἑλλάς" : "ᚾᛟᚱᚦᚱ"}</p>
                  <h3 className="mt-4 font-display text-4xl text-marble sm:text-5xl">{tr(card.title, locale)}</h3>
                  <p className="mt-4 max-w-md text-marble-dim">{tr(card.body, locale)}</p>
                  <p className="label mt-10 inline-flex items-center gap-3 text-gold-bright">
                    {d.ui.explore}
                    <span aria-hidden className="transition-transform group-hover:translate-x-1">
                      →
                    </span>
                  </p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Chapters of a life */}
      <section className="border-y border-gold/10 bg-basalt/60 py-24" aria-labelledby="path-title">
        <div className="container-wide">
          <Reveal>
            <SectionTitle eyebrow={tr(t.pathEyebrow, locale)} title={tr(t.pathTitle, locale)} id="path-title" />
          </Reveal>
          <ol className="grid gap-px overflow-hidden border border-gold/10 bg-gold/10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {chapters.map((c, i) => (
              <li key={c.id} className="bg-obsidian">
                <Link href={href(locale, `/history#${c.id}`)} className="group block h-full p-6 transition-colors hover:bg-slate">
                  <span className={`font-display text-sm tabular-nums ${c.era === "norse" ? "text-frost" : c.era === "transition" ? "text-parchment" : "text-gold"}`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="mt-3 block font-display text-xl leading-tight text-marble group-hover:text-gold-bright">{tr(c.title, locale)}</span>
                  <span className="mt-2 block font-sans text-[0.8rem] leading-snug text-marble-dim">{tr(c.subtitle, locale)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Archive grid */}
      <section className="container-wide py-28" aria-labelledby="archive-title">
        <Reveal>
          <SectionTitle eyebrow={tr(t.archiveEyebrow, locale)} title={tr(t.archiveTitle, locale)} id="archive-title" />
        </Reveal>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {archive.map((a, i) => (
            <Reveal as="li" key={a.key} delay={(i % 4) * 80}>
              <Link href={href(locale, a.path)} className="panel lift group flex h-full items-start gap-5 p-6">
                <Medallion name={a.icon} size={60} tone={a.key === "realms" ? "frost" : "gold"} />
                <span className="min-w-0">
                  <span className="block font-display text-2xl text-marble group-hover:text-gold-bright">{d.nav[a.key]}</span>
                  {a.count !== undefined && a.countLabel && (
                    <span className="mt-1 block font-sans text-sm text-marble-dim">
                      <span className="font-semibold text-gold">{a.count}</span> {tr(a.countLabel, locale)}
                    </span>
                  )}
                </span>
              </Link>
            </Reveal>
          ))}
        </ul>
        <p className="mt-6 font-sans text-sm text-ash">
          {locale === "ru" ? `Также: ${realms.length} миров Севера, ${chapters.length} глав истории.` : `Also: ${realms.length} Norse realms, ${chapters.length} chapters of history.`}
        </p>
      </section>

      {/* Principles */}
      <section className="marble-veins border-t border-gold/10 py-24" aria-labelledby="method-title">
        <div className="container-wide">
          <Reveal>
            <SectionTitle eyebrow={tr(t.methodEyebrow, locale)} title={tr(t.methodTitle, locale)} id="method-title" />
          </Reveal>
          <div className="grid gap-10 md:grid-cols-2 xl:grid-cols-4">
            {method.map((m, i) => (
              <Reveal key={m.icon} delay={i * 90}>
                <Sigil name={m.icon} size={36} className="text-gold" />
                <h3 className="mt-4 font-display text-2xl text-marble">{tr(m.title, locale)}</h3>
                <p className="mt-2 text-[0.98rem] text-marble-dim">{tr(m.body, locale)}</p>
              </Reveal>
            ))}
          </div>
          <p className="mt-12">
            <Link href={href(locale, "/sources")} className="btn btn-ghost">
              {d.nav.sources}
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
