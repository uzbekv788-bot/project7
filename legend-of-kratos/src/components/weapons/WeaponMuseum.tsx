"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { setSearchParams, useSearchParam, useWebGL } from "@/lib/client-hooks";
import type { WeaponModel } from "@/components/three/WeaponViewer";

const Viewer = dynamic(() => import("@/components/three/WeaponViewer"), {
  ssr: false,
  loading: () => <div className="absolute inset-0 grid place-items-center font-sans text-xs uppercase tracking-[0.3em] text-ash">…</div>,
});

export type WeaponView = {
  id: string;
  name: string;
  official: string;
  era: string;
  eraLabel: string;
  model: WeaponModel;
  palette: { metal: string; glow: string; accent: string };
  tagline: string;
  history: string;
  origin: string;
  owners: string;
  appearance: string;
  abilities: string[];
  battles: string[];
  games: { id: string; label: string }[];
  relation: string;
  characters: { id: string; name: string }[];
};

type Labels = {
  history: string;
  origin: string;
  owners: string;
  appearance: string;
  abilities: string;
  battles: string;
  games: string;
  relation: string;
  characters: string;
  viewerNote: string;
  drag: string;
  noWebgl: string;
  select: string;
};

export function WeaponMuseum({ weapons, labels, profileBase, timelineBase }: { weapons: WeaponView[]; labels: Labels; profileBase: string; timelineBase: string }) {
  const param = useSearchParam("w");
  const id = param && weapons.some((x) => x.id === param) ? param : weapons[0].id;
  const gl = useWebGL();
  const pick = (w: string) => setSearchParams({ w });
  const w = weapons.find((x) => x.id === id)!;
  const norse = w.era === "norse";

  return (
    <div>
      <div role="tablist" aria-label={labels.select} className="-mx-[var(--edge)] mb-8 flex gap-2 overflow-x-auto px-[var(--edge)] pb-2">
        {weapons.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            id={`wt-${x.id}`}
            aria-selected={x.id === id}
            aria-controls="weapon-panel"
            onClick={() => pick(x.id)}
            onKeyDown={(e) => {
              const i = weapons.findIndex((y) => y.id === id);
              if (e.key === "ArrowRight") {
                e.preventDefault();
                const n = weapons[(i + 1) % weapons.length].id;
                pick(n);
                document.getElementById(`wt-${n}`)?.focus();
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                const n = weapons[(i - 1 + weapons.length) % weapons.length].id;
                pick(n);
                document.getElementById(`wt-${n}`)?.focus();
              }
            }}
            tabIndex={x.id === id ? 0 : -1}
            className="chip shrink-0 !min-h-11"
            data-active={x.id === id}
          >
            {x.name}
          </button>
        ))}
      </div>

      <div id="weapon-panel" role="tabpanel" aria-labelledby={`wt-${w.id}`} className="grid gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="relative aspect-square overflow-hidden border border-gold/15 bg-[#0d0b0a] sm:aspect-[4/3] lg:aspect-square">
            <div aria-hidden className="pointer-events-none absolute inset-0 z-[1]" style={{ background: `radial-gradient(50% 50% at 50% 55%, ${w.palette.glow}22, transparent 70%)` }} />
            {gl === false ? (
              <div className="absolute inset-0 grid place-items-center p-8 text-center font-sans text-sm text-marble-dim">{labels.noWebgl}</div>
            ) : gl ? (
              <Viewer key={w.id} model={w.model} palette={w.palette} label={`${w.name}: ${labels.viewerNote}`} />
            ) : null}
            <p className="pointer-events-none absolute bottom-3 left-3 z-[2] font-sans text-[0.68rem] text-ash">{labels.drag}</p>
          </div>
          <p className="mt-3 border-l-2 border-ember/60 pl-3 font-sans text-xs leading-relaxed text-marble-dim">{labels.viewerNote}</p>
        </div>

        <article aria-labelledby="w-name">
          <p className={`label ${norse ? "text-frost" : "text-gold"}`}>{w.eraLabel}</p>
          <h2 id="w-name" className="mt-2 font-display text-5xl leading-none text-marble">
            {w.name}
          </h2>
          <p className="mt-2 font-italic text-2xl italic text-parchment">{w.tagline}</p>
          {w.official !== w.name && <p className="mt-1 font-sans text-xs text-ash">{w.official}</p>}

          <dl className="mt-8 space-y-6">
            <div>
              <dt className="label text-gold">{labels.history}</dt>
              <dd className="mt-2 text-marble-dim">{w.history}</dd>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <dt className="label text-gold">{labels.origin}</dt>
                <dd className="mt-2 text-[0.95rem] text-marble-dim">{w.origin}</dd>
              </div>
              <div>
                <dt className="label text-gold">{labels.owners}</dt>
                <dd className="mt-2 text-[0.95rem] text-marble-dim">{w.owners}</dd>
              </div>
            </div>
            <div>
              <dt className="label text-gold">{labels.appearance}</dt>
              <dd className="mt-2 text-[0.95rem] text-marble-dim">{w.appearance}</dd>
            </div>
            <div>
              <dt className="label text-gold">{labels.abilities}</dt>
              <dd className="mt-2">
                <ul className="space-y-1.5 text-[0.95rem] text-marble-dim">
                  {w.abilities.map((a) => (
                    <li key={a} className="flex gap-3">
                      <span aria-hidden className={norse ? "text-frost" : "text-gold"}>
                        ◆
                      </span>
                      {a}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
            <div>
              <dt className="label text-gold">{labels.battles}</dt>
              <dd className="mt-2">
                <ul className="space-y-1.5 text-[0.95rem] text-marble-dim">
                  {w.battles.map((a) => (
                    <li key={a}>— {a}</li>
                  ))}
                </ul>
              </dd>
            </div>
            <div>
              <dt className="label text-gold">{labels.relation}</dt>
              <dd className="mt-2 text-[0.95rem] text-marble-dim">{w.relation}</dd>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <dt className="label text-gold">{labels.games}</dt>
                <dd className="mt-2 flex flex-wrap gap-1.5">
                  {w.games.map((g) => (
                    <Link key={g.id} href={`${timelineBase}?game=${g.id}`} className="border border-gold/30 px-2 py-0.5 font-sans text-[0.7rem] text-gold hover:bg-gold/10">
                      {g.label}
                    </Link>
                  ))}
                </dd>
              </div>
              {w.characters.length > 0 && (
                <div>
                  <dt className="label text-gold">{labels.characters}</dt>
                  <dd className="mt-2 flex flex-wrap gap-1.5">
                    {w.characters.map((c) => (
                      <Link key={c.id} href={`${profileBase}${c.id}/`} className="chip !min-h-8 !px-2.5 !py-1 !text-[0.7rem]">
                        {c.name}
                      </Link>
                    ))}
                  </dd>
                </div>
              )}
            </div>
          </dl>
        </article>
      </div>
    </div>
  );
}
