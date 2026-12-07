"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { setSearchParams, useSearchParam } from "@/lib/client-hooks";

type MapGame = "gow2018" | "ragnarok";
type Access = "explorable" | "optional" | "story" | "unreachable";
export type RealmCard = {
  id: string;
  name: string;
  norse: string;
  kind: string;
  description: Partial<Record<MapGame, string>>;
  access: Record<MapGame, Access>;
  count: Record<MapGame, number>;
  tone: { base: string; accent: string; glow: string };
  href: string;
};

const POS: Record<string, [number, number]> = {
  asgard: [500, 80],
  alfheim: [230, 170],
  vanaheim: [770, 170],
  svartalfheim: [150, 370],
  midgard: [500, 370],
  jotunheim: [850, 370],
  niflheim: [230, 570],
  muspelheim: [770, 570],
  helheim: [500, 650],
};

const accessTone: Record<Access, string> = {
  explorable: "#7fb2a5",
  optional: "#e6c67e",
  story: "#e0702a",
  unreachable: "#8e1b1b",
};

export type RealmSelectLabels = {
  game2018: string;
  ragnarok: string;
  places: string;
  access: Record<Access, string>;
  open: string;
  diagram: string;
  legend: string;
  schematic: string;
};

export function RealmSelect({
  realms,
  labels,
  selected,
  onSelect,
}: {
  realms: RealmCard[];
  labels: RealmSelectLabels;
  /** The realm open in the atlas below, if any. */
  selected?: string;
  /** Open a realm in the atlas instead of navigating to its page. */
  onSelect?: (id: string) => void;
}) {
  const router = useRouter();
  const param = useSearchParam("game");
  const game: MapGame = param === "ragnarok" ? "ragnarok" : "gow2018";
  const [hover, setHover] = useState<string | null>(null);
  const pick = (g: MapGame) => setSearchParams({ game: g });
  const go = (r: RealmCard) => (onSelect ? onSelect(r.id) : router.push(`${r.href}?game=${game}`));
  const hovered = realms.find((r) => r.id === hover);

  return (
    <div>
      <div role="radiogroup" aria-label={labels.legend} className="mb-8 flex flex-wrap items-center gap-2">
        {(["gow2018", "ragnarok"] as MapGame[]).map((g) => (
          <button key={g} type="button" role="radio" aria-checked={game === g} data-active={game === g} className="chip !min-h-11 !px-4" onClick={() => pick(g)}>
            {g === "gow2018" ? labels.game2018 : labels.ragnarok}
          </button>
        ))}
        <ul className="ml-auto flex flex-wrap gap-x-5 gap-y-2 font-sans text-xs text-marble-dim">
          {(Object.keys(accessTone) as Access[]).map((a) => (
            <li key={a} className="flex items-center gap-2">
              <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: accessTone[a] }} />
              {labels.access[a]}
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr]">
        <figure className="relative overflow-hidden border border-frost/15 bg-[#0a1014]">
          <svg viewBox="0 0 1000 720" className="block w-full" role="group" aria-label={labels.diagram}>
            <defs>
              <radialGradient id="ys-glow">
                <stop offset="0" stopColor="#9cc3d5" stopOpacity=".2" />
                <stop offset="1" stopColor="#9cc3d5" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="500" cy="370" r="340" fill="url(#ys-glow)" />
            {/* Trunk, branches and roots of the World Tree (original drawing) */}
            <g fill="none" stroke="#c9a45c" strokeOpacity=".45" strokeLinecap="round">
              <path d="M500 710 C 492 560 508 220 500 40" strokeWidth="14" />
              <path d="M500 250 C 420 210 320 190 230 170" strokeWidth="7" />
              <path d="M500 250 C 580 210 680 190 770 170" strokeWidth="7" />
              <path d="M500 380 C 380 380 260 375 150 370" strokeWidth="5" />
              <path d="M500 380 C 620 380 740 375 850 370" strokeWidth="5" />
              <path d="M500 520 C 420 545 320 560 230 570" strokeWidth="7" />
              <path d="M500 520 C 580 545 680 560 770 570" strokeWidth="7" />
            </g>
            {realms.map((r) => {
              const [x, y] = POS[r.id] ?? [500, 370];
              const a = r.access[game];
              const on = hover === r.id || selected === r.id;
              return (
                <g
                  key={r.id}
                  transform={`translate(${x} ${y})`}
                  role={onSelect ? "button" : "link"}
                  aria-pressed={onSelect ? selected === r.id : undefined}
                  tabIndex={0}
                  aria-label={`${r.name} — ${labels.access[a]}`}
                  className="cursor-pointer outline-none [&:focus-visible_.fr]:opacity-100"
                  onMouseEnter={() => setHover(r.id)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(r.id)}
                  onBlur={() => setHover(null)}
                  onClick={() => go(r)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      go(r);
                    }
                  }}
                >
                  <circle r="60" fill={r.tone.base} stroke={r.tone.glow} strokeOpacity={on ? 0.9 : 0.4} strokeWidth="2" />
                  <circle className={selected === r.id ? "fr opacity-100" : "fr opacity-0"} r="68" fill="none" stroke="#e6c67e" strokeWidth="2" />
                  <circle r="48" fill="none" stroke={r.tone.accent} strokeOpacity=".25" />
                  <circle cx="40" cy="-40" r="8" fill={accessTone[a]} stroke="#0a0908" strokeWidth="3" />
                  <text y="-4" textAnchor="middle" fontSize="19" fill="#ede6d8" className="font-display">
                    {r.name}
                  </text>
                  <text y="18" textAnchor="middle" fontSize="11" fill={r.tone.glow} opacity=".8" className="font-sans">
                    {r.norse}
                  </text>
                </g>
              );
            })}
          </svg>
          <figcaption className="border-t border-frost/15 px-4 py-2 font-sans text-xs text-ash">{labels.schematic}</figcaption>
        </figure>

        <div className="panel-frost min-h-[18rem] p-6" aria-live="polite">
          {hovered ? (
            <>
              <p className="label text-[0.64rem] text-frost">{hovered.norse}</p>
              <h2 className="mt-1 font-display text-4xl text-marble">{hovered.name}</h2>
              <p className="font-sans text-sm text-marble-dim">{hovered.kind}</p>
              <p className="mt-3 inline-flex items-center gap-2 font-sans text-xs font-semibold uppercase tracking-wider" style={{ color: accessTone[hovered.access[game]] }}>
                <span className="h-2 w-2 rounded-full" style={{ background: accessTone[hovered.access[game]] }} />
                {labels.access[hovered.access[game]]}
              </p>
              {hovered.description[game] && <p className="mt-4 text-marble-dim">{hovered.description[game]}</p>}
              <p className="mt-4 font-sans text-sm text-ash">
                {labels.places}: <span className="text-gold-bright">{hovered.count[game]}</span>
              </p>
            </>
          ) : (
            <ul className="space-y-2">
              {realms.map((r) => (
                <li key={r.id}>
                  {(() => {
                    const inner = (
                      <>
                        <span>
                          <span className="font-display text-xl text-marble">{r.name}</span>
                          <span className="ml-2 font-sans text-xs text-ash">{r.kind}</span>
                        </span>
                        <span className="flex items-center gap-2 font-sans text-[0.7rem] text-marble-dim">
                          {labels.access[r.access[game]]}
                          <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: accessTone[r.access[game]] }} />
                        </span>
                      </>
                    );
                    const cls = `flex w-full items-center justify-between gap-4 border-b border-frost/10 py-2 text-left hover:text-gold-bright ${selected === r.id ? "text-gold-bright" : ""}`;
                    return onSelect ? (
                      <button type="button" className={cls} aria-pressed={selected === r.id} onClick={() => onSelect(r.id)} onMouseEnter={() => setHover(r.id)}>
                        {inner}
                      </button>
                    ) : (
                      <Link href={`${r.href}?game=${game}`} className={cls} onMouseEnter={() => setHover(r.id)}>
                        {inner}
                      </Link>
                    );
                  })()}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ul className="mt-14 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {realms.map((r) => (
          <li key={r.id}>
            <Link href={`${r.href}?game=${game}`} className="panel-frost lift group block h-full overflow-hidden">
              <div className="relative h-28" style={{ background: `radial-gradient(80% 120% at 80% 0%, ${r.tone.glow}33, transparent 60%), ${r.tone.base}` }}>
                <span className="absolute bottom-3 left-5 font-display text-4xl text-marble group-hover:text-gold-bright">{r.name}</span>
                <span className="absolute right-4 top-3 font-sans text-xs text-ice/70">{r.norse}</span>
              </div>
              <div className="p-5">
                <p className="font-sans text-sm text-marble-dim">{r.kind}</p>
                <dl className="mt-4 grid grid-cols-2 gap-3 font-sans text-xs">
                  {(["gow2018", "ragnarok"] as MapGame[]).map((g) => (
                    <div key={g} className={game === g ? "" : "opacity-60"}>
                      <dt className="text-ash">{g === "gow2018" ? labels.game2018 : labels.ragnarok}</dt>
                      <dd className="mt-1 flex items-center gap-2 text-marble">
                        <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: accessTone[r.access[g]] }} />
                        {labels.access[r.access[g]]}
                      </dd>
                      <dd className="mt-0.5 text-ash">
                        {labels.places}: {r.count[g]}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
