import Link from "next/link";
import { notFound } from "next/navigation";
import { RecentlyViewed, TrackView } from "@/components/client";
import { MediaFigure, Portrait } from "@/components/MediaFigure";
import { Medallion } from "@/components/Sigil";
import { Breadcrumbs, GameTag, OutcomeBadge } from "@/components/ui";
import { characterById, characters } from "@/data/characters";
import { events } from "@/data/history";
import { categoryLabel, battleGroupLabel } from "@/data/labels";
import { mediaFor, portraitOf, srcSetOf } from "@/data/media";
import { familyTree, relationshipGraphs, type RelType } from "@/data/relationships";
import { getDictionary } from "@/lib/dictionary";
import { href, locales, type L, type Locale, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";

export const dynamicParams = false;
export function generateStaticParams() {
  return locales.flatMap((locale) => characters.map((c) => ({ locale, id: c.id })));
}

type Params = Promise<{ locale: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { id } = await params;
  const l = await resolveLocale(params);
  const c = characterById[id];
  if (!c) return {};
  return pageMeta(l, `/characters/${id}`, `${tr(c.name, l)} — ${tr(c.title, l)}`, c.intro);
}

type Link2 = { id: string; label: L };

const relWord: Record<RelType, { fwd: L; back: L }> = {
  parent: { fwd: { ru: "Ребёнок", en: "Child" }, back: { ru: "Родитель", en: "Parent" } },
  spouse: { fwd: { ru: "Супруг(а)", en: "Spouse" }, back: { ru: "Супруг(а)", en: "Spouse" } },
  sibling: { fwd: { ru: "Брат / сестра", en: "Sibling" }, back: { ru: "Брат / сестра", en: "Sibling" } },
  ally: { fwd: { ru: "Союзник", en: "Ally" }, back: { ru: "Союзник", en: "Ally" } },
  enemy: { fwd: { ru: "Враг", en: "Enemy" }, back: { ru: "Враг", en: "Enemy" } },
  killed: { fwd: { ru: "Убит(а) этим персонажем", en: "Killed by this character" }, back: { ru: "Убийца", en: "Killer" } },
};

/** Relations from both relationship graphs and the family tree, de-duplicated. */
function connections(id: string): Link2[] {
  const out: Link2[] = [];
  const seen = new Set<string>();
  const push = (other: string, label: L) => {
    const key = `${other}:${label.en}`;
    if (seen.has(key) || !characterById[other]) return;
    seen.add(key);
    out.push({ id: other, label });
  };
  for (const g of relationshipGraphs)
    for (const e of g.edges) {
      if (e.a === id) push(e.b, relWord[e.type].fwd);
      else if (e.b === id) push(e.a, relWord[e.type].back);
    }
  for (const e of familyTree.edges) {
    const t: RelType = e.link === "marriage" ? "spouse" : e.link === "sibling" ? "sibling" : "parent";
    if (e.from === id) push(e.to, relWord[t].fwd);
    else if (e.to === id) push(e.from, relWord[t].back);
  }
  return out;
}

function Block({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section aria-labelledby={id} className="border-t border-gold/10 py-10 first:border-t-0 first:pt-0">
      <h2 id={id} className="eyebrow mb-4">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function CharacterPage({ params }: { params: Params }) {
  const { id } = await params;
  const locale: Locale = await resolveLocale(params);
  const c = characterById[id];
  if (!c) notFound();
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const norse = c.era === "norse";
  const tone = norse ? "frost" : "gold";
  const rel = connections(c.id);
  const linked = events.filter((e) => e.who.includes(c.id)).sort((a, b) => a.order - b.order);
  const scenes = mediaFor({ character: c.id });
  const portrait = portraitOf(c.id);
  const backdrop = scenes.find((m) => m.width / m.height > 1.3);
  const sameEra = characters.filter((x) => x.era === c.era);
  const idx = sameEra.findIndex((x) => x.id === c.id);
  const prev = sameEra[(idx - 1 + sameEra.length) % sameEra.length];
  const next = sameEra[(idx + 1) % sameEra.length];
  const outcomes = c.outcomes.length ? c.outcomes : [];

  return (
    <>
      <TrackView id={c.id} name={c.name} />
      <header className="grain vignette relative overflow-hidden border-b border-gold/10 pb-14 pt-[calc(var(--header-h)+3rem)]">
        {backdrop && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={backdrop.src}
            srcSet={srcSetOf(backdrop)}
            sizes="100vw"
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full scale-105 object-cover opacity-30 blur-[2px]"
            style={{ objectPosition: backdrop.focus }}
          />
        )}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background: `linear-gradient(90deg, rgba(10,9,8,.96) 0%, rgba(10,9,8,.78) 45%, rgba(10,9,8,.55) 100%), linear-gradient(0deg, #0a0908 0%, transparent 40%), ${
              norse
                ? "radial-gradient(60% 80% at 75% 10%, rgba(156,195,213,.16), transparent 60%)"
                : "radial-gradient(60% 80% at 75% 10%, rgba(224,112,42,.18), transparent 60%)"
            }`,
          }}
        />
        <div className="container-wide relative z-[2]">
          <Breadcrumbs
            items={[
              { label: d.nav.home, href: href(locale, "/") },
              { label: d.nav.characters, href: href(locale, "/characters") },
              { label: tr(c.name, locale) },
            ]}
          />
          <div className="mt-8 flex flex-col gap-8 md:flex-row md:items-end">
            <div className="relative w-56 shrink-0 sm:w-64 lg:w-72">
              <div className={`relative aspect-[4/5] overflow-hidden border ${norse ? "border-frost/30" : "border-gold/30"} bg-basalt shadow-[0_30px_80px_-20px_rgba(0,0,0,.9)]`}>
                <Portrait item={portrait} locale={locale} name={tr(c.name, locale)} small={false} priority emblem={{ sigil: c.sigil, era: c.era }} />
                <div aria-hidden className="pointer-events-none absolute inset-0 shadow-[inset_0_0_60px_rgba(0,0,0,.55)]" />
              </div>
              <div className="absolute -bottom-6 -right-6 hidden sm:block">
                <Medallion name={c.sigil} size={72} tone={tone} title={tr(c.name, locale)} />
              </div>
            </div>
            <div className="min-w-0">
              <p className={`label ${norse ? "text-frost" : "text-gold"}`}>
                {d.ui[c.era]} · {tr(categoryLabel[c.category], locale)}
              </p>
              <h1 className="mt-2 font-display text-[clamp(2.8rem,7vw,5.5rem)] leading-none text-marble">{tr(c.name, locale)}</h1>
              <p className="mt-2 font-italic text-2xl italic text-parchment">{tr(c.title, locale)}</p>
              {c.official !== tr(c.name, locale) && (
                <p className="mt-1 font-sans text-xs text-ash">
                  {ru ? "В английской версии игр" : "In the games' English release"}: {c.official}
                </p>
              )}
              {outcomes.length > 0 && c.id !== "kratos" && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {outcomes.map((o) => (
                    <OutcomeBadge key={o} outcome={o} locale={locale} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="container-wide grid gap-14 py-14 lg:grid-cols-[1fr_22rem]">
        <article className="min-w-0">
          <Block title={d.ui.introduction} id="s-intro">
            <p className="text-xl leading-relaxed text-marble">{tr(c.intro, locale)}</p>
          </Block>

          {scenes.length > 0 && (
            <Block title={ru ? "Кадры из игр" : "From the games"} id="s-scenes">
              <div className="grid gap-6 sm:grid-cols-2">
                {scenes.slice(0, 6).map((m, i) => (
                  <MediaFigure key={m.id} item={m} locale={locale} small className={i === 0 && scenes.length % 2 === 1 ? "sm:col-span-2" : ""} />
                ))}
              </div>
            </Block>
          )}

          {c.bio && (
            <Block title={d.ui.biography} id="s-bio">
              <div className="prose-legend max-w-3xl text-marble-dim">
                <p>{tr(c.bio, locale)}</p>
              </div>
            </Block>
          )}

          {(c.role || c.relationship) && (
            <Block title={d.ui.roleInLife} id="s-role">
              <div className="grid gap-6 md:grid-cols-2">
                {c.role && (
                  <div className={norse ? "panel-frost p-6" : "panel p-6"}>
                    <p className="label text-ash">{d.ui.roleInLife}</p>
                    <p className="mt-2 text-marble">{tr(c.role, locale)}</p>
                  </div>
                )}
                {c.relationship && (
                  <div className={norse ? "panel-frost p-6" : "panel p-6"}>
                    <p className="label text-ash">{d.ui.relationWithKratos}</p>
                    <p className="mt-2 text-marble">{tr(c.relationship, locale)}</p>
                  </div>
                )}
              </div>
            </Block>
          )}

          {c.powers && c.powers.length > 0 && (
            <Block title={d.ui.powers} id="s-powers">
              <ul className="grid gap-2 sm:grid-cols-2">
                {c.powers.map((p, i) => (
                  <li key={i} className="flex gap-3 text-marble-dim">
                    <span aria-hidden className={norse ? "text-frost" : "text-gold"}>
                      ◆
                    </span>
                    {tr(p, locale)}
                  </li>
                ))}
              </ul>
            </Block>
          )}

          {c.encounter && (
            <Block title={d.ui.outcome} id="s-outcome">
              <div className={`${norse ? "panel-frost" : "panel"} p-6 sm:p-8`}>
                <div className="flex flex-wrap items-center gap-3">
                  <OutcomeBadge outcome={c.encounter.outcome} locale={locale} />
                  <GameTag id={c.encounter.game} locale={locale} link />
                  <Link href={`${href(locale, "/battles")}#${c.encounter.group}`} className="label text-[0.66rem] text-ash hover:text-gold-bright">
                    {tr(battleGroupLabel[c.encounter.group].name, locale)} →
                  </Link>
                </div>
                <dl className="mt-6 grid gap-6 md:grid-cols-3">
                  <div>
                    <dt className="label text-gold">{d.ui.whyMet}</dt>
                    <dd className="mt-2 text-[0.96rem] text-marble-dim">{tr(c.encounter.why, locale)}</dd>
                  </div>
                  <div>
                    <dt className="label text-gold">{d.ui.whatHappened}</dt>
                    <dd className="mt-2 text-[0.96rem] text-marble-dim">{tr(c.encounter.what, locale)}</dd>
                  </div>
                  <div>
                    <dt className="label text-gold">{d.ui.consequences}</dt>
                    <dd className="mt-2 text-[0.96rem] text-marble-dim">{tr(c.encounter.consequences, locale)}</dd>
                  </div>
                </dl>
              </div>
            </Block>
          )}

          {((c.events && c.events.length > 0) || linked.length > 0) && (
            <Block title={d.ui.keyEvents} id="s-events">
              {c.events && c.events.length > 0 && (
                <ol className="space-y-2">
                  {c.events.map((e, i) => (
                    <li key={i} className="flex gap-4 text-marble-dim">
                      <span className="w-6 shrink-0 font-display tabular-nums text-gold">{i + 1}</span>
                      {tr(e, locale)}
                    </li>
                  ))}
                </ol>
              )}
              {linked.length > 0 && (
                <div className="mt-6">
                  <p className="label mb-3 text-ash">{ru ? "В хронологии" : "In the history"}</p>
                  <ul className="flex flex-wrap gap-2">
                    {linked.map((e) => (
                      <li key={e.id}>
                        <Link href={href(locale, `/history#${e.id}`)} className="chip">
                          {tr(e.title, locale)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Block>
          )}

          {c.myth && (
            <Block title={`${d.ui.gameVersion} / ${d.ui.mythVersion}`} id="s-myth">
              <div className="grid overflow-hidden border border-gold/15 md:grid-cols-2">
                <div className="bg-slate/60 p-6 sm:p-8">
                  <p className="label text-gold">{d.ui.gameVersion}</p>
                  <p className="mt-3 text-marble-dim">{tr(c.intro, locale)}</p>
                  {c.role && <p className="mt-3 text-marble-dim">{tr(c.role, locale)}</p>}
                </div>
                <div className="border-t border-gold/15 bg-basalt p-6 sm:p-8 md:border-l md:border-t-0">
                  <p className="label text-parchment">{d.ui.mythVersion}</p>
                  <p className="mt-3 text-marble-dim">{tr(c.myth, locale)}</p>
                  {c.mythFamily && (
                    <p className="mt-4 border-t border-gold/10 pt-4 text-sm text-marble-dim">
                      <span className="label mr-2 text-ash">{d.ui.family}:</span>
                      {tr(c.mythFamily, locale)}
                    </p>
                  )}
                </div>
              </div>
            </Block>
          )}

          {c.facts && c.facts.length > 0 && (
            <Block title={d.ui.funFacts} id="s-facts">
              <ul className="space-y-3">
                {c.facts.map((f, i) => (
                  <li key={i} className="border-l-2 border-gold/40 pl-4 text-marble-dim">
                    {tr(f, locale)}
                  </li>
                ))}
              </ul>
            </Block>
          )}

          <nav aria-label={ru ? "Соседние профили" : "Adjacent profiles"} className="mt-6 grid gap-4 border-t border-gold/10 pt-10 sm:grid-cols-2">
            <Link href={href(locale, `/characters/${prev.id}`)} className="panel lift block p-5">
              <span className="label text-ash">← {d.ui.previous}</span>
              <span className="mt-1 block font-display text-2xl text-marble">{tr(prev.name, locale)}</span>
            </Link>
            <Link href={href(locale, `/characters/${next.id}`)} className="panel lift block p-5 text-right">
              <span className="label text-ash">{d.ui.next} →</span>
              <span className="mt-1 block font-display text-2xl text-marble">{tr(next.name, locale)}</span>
            </Link>
          </nav>
        </article>

        <aside className="space-y-10">
          <section aria-labelledby="s-games" className={`${norse ? "panel-frost" : "panel"} p-6`}>
            <h2 id="s-games" className="eyebrow mb-4">
              {d.ui.appearances}
            </h2>
            <ul className="flex flex-wrap gap-1.5">
              {c.games.map((g) => (
                <li key={g}>
                  <GameTag id={g} locale={locale} link />
                </li>
              ))}
            </ul>
          </section>

          {rel.length > 0 && (
            <section aria-labelledby="s-rel">
              <h2 id="s-rel" className="eyebrow mb-4">
                {d.ui.family}
              </h2>
              <ul className="divide-y divide-gold/10 border-y border-gold/10">
                {rel.map((r) => (
                  <li key={`${r.id}-${r.label.en}`}>
                    <Link href={href(locale, `/characters/${r.id}`)} className="flex items-baseline justify-between gap-4 py-2.5 hover:text-gold-bright">
                      <span className="font-display text-lg text-marble">{tr(characterById[r.id].name, locale)}</span>
                      <span className="text-right font-sans text-[0.72rem] text-ash">{tr(r.label, locale)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href={href(locale, "/relationships")} className="label mt-4 inline-block text-[0.68rem] text-gold hover:text-gold-bright">
                {d.nav.relationships} →
              </Link>
            </section>
          )}

          <RecentlyViewed locale={locale} title={d.ui.recentlyViewed} exclude={c.id} basePath={href(locale, "/characters/")} />
        </aside>
      </div>
    </>
  );
}
