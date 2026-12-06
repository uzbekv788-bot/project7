import Link from "next/link";
import { notFound } from "next/navigation";
import { RealmMap, type CollectibleInfo, type MapLoc, type RealmInfo } from "@/components/realms/RealmMap";
import { Breadcrumbs } from "@/components/ui";
import { characterById } from "@/data/characters";
import { gameById } from "@/data/games";
import { eventById } from "@/data/history";
import { mediaById } from "@/data/media";
import { collectibles, locations, realmById, realms } from "@/data/norse-map";
import { getDictionary } from "@/lib/dictionary";
import { href, locales, tr } from "@/lib/i18n";
import { pageMeta, resolveLocale } from "@/lib/meta";
import { realmMapLabels } from "@/lib/realm-labels";

export const dynamicParams = false;
export function generateStaticParams() {
  return locales.flatMap((locale) => realms.map((r) => ({ locale, realm: r.id })));
}

type Params = Promise<{ locale: string; realm: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { realm } = await params;
  const l = await resolveLocale(params);
  const r = realmById[realm];
  if (!r) return {};
  return pageMeta(l, `/realms/${realm}`, `${tr(r.name, l)} — ${tr(r.kind, l)}`, r.myth);
}

export default async function RealmPage({ params }: { params: Params }) {
  const { realm: id } = await params;
  const locale = await resolveLocale(params);
  const r = realmById[id];
  if (!r) notFound();
  const d = getDictionary(locale);
  const ru = locale === "ru";
  const i = realms.findIndex((x) => x.id === id);
  const prev = realms[(i - 1 + realms.length) % realms.length];
  const next = realms[(i + 1) % realms.length];

  const realm: RealmInfo = {
    id: r.id,
    name: tr(r.name, locale),
    norse: r.norse,
    kind: tr(r.kind, locale),
    myth: tr(r.myth, locale),
    description: Object.fromEntries(Object.entries(r.description).map(([g, v]) => [g, tr(v, locale)])),
    access: r.access,
    limits: { gow2018: tr(r.limits.gow2018, locale), ragnarok: tr(r.limits.ragnarok, locale) },
    tone: r.tone,
    realmCounts: (r.realmCounts ?? {}) as RealmInfo["realmCounts"],
    events: r.events.filter((e) => eventById[e]).map((e) => ({ id: e, title: tr(eventById[e].title, locale) })),
    artwork: (r.artwork ?? []).map((m) => mediaById[m]).filter(Boolean),
  };
  const locs: MapLoc[] = locations
    .filter((l) => l.realm === id)
    .map((l) => ({
      id: l.id,
      name: tr(l.name, locale),
      official: l.official,
      games: l.games,
      x: l.x,
      y: l.y,
      kind: l.kind,
      description: tr(l.description, locale),
      detail: Object.fromEntries(Object.entries(l.detail ?? {}).map(([g, v]) => [g, tr(v, locale)])),
      events: (l.events ?? []).filter((e) => eventById[e]).map((e) => ({ id: e, title: tr(eventById[e].title, locale) })),
      characters: (l.characters ?? []).filter((c) => characterById[c]).map((c) => ({ id: c, name: tr(characterById[c].name, locale) })),
      enemies: (l.enemies ?? []).map((e) => tr(e, locale)),
      facts: (l.facts ?? []).map((f) => tr(f, locale)),
      connections: l.connections,
      counts: (l.counts ?? {}) as MapLoc["counts"],
      valkyrie: l.valkyrie,
    }));
  const cols: CollectibleInfo[] = collectibles.map((c) => ({
    key: c.key,
    name: { gow2018: tr(c.name.gow2018, locale), ragnarok: tr(c.name.ragnarok, locale) },
    total: c.total,
    perRegion: c.perRegion,
    note: Object.fromEntries(Object.entries(c.note ?? {}).map(([g, v]) => [g, tr(v, locale)])),
  }));

  return (
    <>
      <header className="relative overflow-hidden border-b border-frost/15 pb-10 pt-[calc(var(--header-h)+2.5rem)]">
        <div aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(60% 90% at 80% 0%, ${r.tone.glow}22, transparent 60%), linear-gradient(180deg, ${r.tone.base}, #0a0908)` }} />
        <div className="container-wide relative">
          <Breadcrumbs
            items={[
              { label: d.nav.home, href: href(locale, "/") },
              { label: d.nav.realms, href: href(locale, "/realms") },
              { label: tr(r.name, locale) },
            ]}
          />
          <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="eyebrow !text-frost">
                {r.norse} · {tr(r.kind, locale)}
              </p>
              <h1 className="mt-3 font-display text-[clamp(3rem,7vw,5.5rem)] leading-none text-marble">{tr(r.name, locale)}</h1>
            </div>
            <Link href={href(locale, "/realms")} className="btn btn-ghost">
              ← {d.ui.backToRealms}
            </Link>
          </div>
        </div>
      </header>
      <div className="container-wide py-10">
        <RealmMap
          realm={realm}
          locs={locs}
          collectibles={cols}
          labels={realmMapLabels(locale)}
          locale={locale}
          officialUrl={{ gow2018: gameById.gow2018.official ?? "https://www.playstation.com/", ragnarok: gameById.ragnarok.official ?? "https://www.playstation.com/" }}
          basePath={{ history: href(locale, "/history"), characters: href(locale, "/characters/") }}
        />
        <nav aria-label={ru ? "Другие миры" : "Other realms"} className="mt-16 grid gap-4 border-t border-frost/15 pt-10 sm:grid-cols-3">
          <Link href={href(locale, `/realms/${prev.id}`)} className="panel-frost lift block p-5">
            <span className="label text-ash">← {d.ui.previous}</span>
            <span className="mt-1 block font-display text-2xl text-marble">{tr(prev.name, locale)}</span>
          </Link>
          <Link href={href(locale, "/realms")} className="panel-frost lift grid place-items-center p-5 text-center">
            <span className="label text-frost">{d.ui.selectRealm}</span>
          </Link>
          <Link href={href(locale, `/realms/${next.id}`)} className="panel-frost lift block p-5 text-right">
            <span className="label text-ash">{d.ui.next} →</span>
            <span className="mt-1 block font-display text-2xl text-marble">{tr(next.name, locale)}</span>
          </Link>
        </nav>
      </div>
    </>
  );
}
