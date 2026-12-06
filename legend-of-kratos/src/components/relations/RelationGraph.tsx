"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { setSearchParams, useSearchParam } from "@/lib/client-hooks";
import { Sigil } from "@/components/Sigil";
import type { RelType } from "@/data/relationships";
import type { SigilKey } from "@/data/types";

export type GraphNode = { id: string; x: number; y: number; name: string; title: string; sigil: SigilKey };
export type GraphEdge = { a: string; b: string; type: RelType; note?: string };
export type GraphView = { id: "greek" | "norse"; title: string; width: number; height: number; nodes: GraphNode[]; edges: GraphEdge[] };

export const relStyle: Record<RelType, { color: string; dash?: string; width: number; arrow?: boolean; double?: boolean }> = {
  parent: { color: "#c9a45c", width: 1.6, arrow: true },
  spouse: { color: "#d9cdb4", width: 4, double: true },
  sibling: { color: "#b07a44", width: 2, dash: "1 6" },
  ally: { color: "#7fb2a5", width: 1.8, dash: "9 6" },
  enemy: { color: "#e0702a", width: 1.8, dash: "3 4" },
  killed: { color: "#c4302a", width: 2, arrow: true },
};

/** A small inline sample of a line style, for legends. */
export function LineSample({ type }: { type: RelType }) {
  const s = relStyle[type];
  return (
    <svg width="40" height="12" viewBox="0 0 40 12" aria-hidden className="shrink-0">
      <line x1="2" y1="6" x2={s.arrow ? 30 : 38} y2="6" stroke={s.color} strokeWidth={s.width} strokeDasharray={s.dash} strokeLinecap="round" />
      {s.double && <line x1="2" y1="6" x2="38" y2="6" stroke="#0a0908" strokeWidth={1.4} />}
      {s.arrow && <path d="M30 2 38 6 30 10z" fill={s.color} />}
    </svg>
  );
}

export function RelationGraph({
  graphs,
  types,
  labels,
  profileBase,
}: {
  graphs: GraphView[];
  types: { id: RelType; name: string }[];
  labels: { era: string; types: string; hint: string; open: string; relations: string; list: string; none: string; showAll: string; dir: Record<RelType, [string, string]> };
  profileBase: string;
}) {
  const router = useRouter();
  const era: "greek" | "norse" = useSearchParam("era") === "norse" ? "norse" : "greek";
  const [active, setActive] = useState<Set<RelType>>(() => new Set(types.map((t) => t.id)));
  const [focus, setFocus] = useState<string | null>(null);

  const chooseEra = (e: "greek" | "norse") => {
    setFocus(null);
    setSearchParams({ era: e });
  };

  const g = graphs.find((x) => x.id === era)!;
  const byId = useMemo(() => Object.fromEntries(g.nodes.map((n) => [n.id, n])), [g]);
  const edges = g.edges.filter((e) => active.has(e.type));

  // Edges between the same pair are bent apart so they never overlap.
  const bends = useMemo(() => {
    const count: Record<string, number> = {};
    const idx: number[] = [];
    for (const e of edges) {
      const k = [e.a, e.b].sort().join("|");
      idx.push(count[k] ?? 0);
      count[k] = (count[k] ?? 0) + 1;
    }
    return edges.map((e, i) => {
      const k = [e.a, e.b].sort().join("|");
      const n = count[k];
      const flip = e.a < e.b ? 1 : -1;
      return n === 1 ? 0 : (idx[i] - (n - 1) / 2) * 34 * flip;
    });
  }, [edges]);

  const linked = (id: string) => edges.filter((e) => e.a === id || e.b === id);
  const focusEdges = focus ? new Set(linked(focus)) : null;
  const neighbours = focus ? new Set(linked(focus).flatMap((e) => [e.a, e.b])) : null;
  const focusNode = focus ? byId[focus] : null;

  const toggle = (t: RelType) =>
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next.size ? next : new Set(types.map((x) => x.id));
    });

  const R = 26;

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div role="radiogroup" aria-label={labels.era} className="inline-flex border border-gold/25 p-1">
          {graphs.map((x) => (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={era === x.id}
              onClick={() => chooseEra(x.id)}
              className={`min-h-10 px-5 font-sans text-xs font-bold uppercase tracking-[0.14em] transition-colors ${era === x.id ? (x.id === "norse" ? "bg-frost/15 text-ice" : "bg-gold/15 text-gold-bright") : "text-marble-dim hover:text-marble"}`}
            >
              {x.title}
            </button>
          ))}
        </div>
        <div role="group" aria-label={labels.types} className="flex flex-wrap gap-2">
          {types.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={active.has(t.id)}
              onClick={() => toggle(t.id)}
              className={`inline-flex min-h-10 items-center gap-2 border px-3 font-sans text-[0.74rem] font-semibold transition-colors ${active.has(t.id) ? "border-gold/50 bg-gold/10 text-marble" : "border-stone text-ash line-through decoration-ash/60 opacity-70 hover:opacity-100"}`}
            >
              <LineSample type={t.id} />
              {t.name}
            </button>
          ))}
          {active.size < types.length && (
            <button type="button" className="chip" onClick={() => setActive(new Set(types.map((x) => x.id)))}>
              {labels.showAll}
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="panel relative overflow-x-auto">
          <p className="sticky left-0 px-4 pt-3 font-sans text-xs text-ash">{labels.hint}</p>
          <svg viewBox={`0 0 ${g.width} ${g.height}`} className="block h-auto w-full min-w-[46rem]" role="group" aria-label={g.title} onMouseLeave={() => setFocus(null)}>
            <defs>
              {(Object.keys(relStyle) as RelType[])
                .filter((t) => relStyle[t].arrow)
                .map((t) => (
                  <marker key={t} id={`arrow-${t}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M0 0 10 5 0 10z" fill={relStyle[t].color} />
                  </marker>
                ))}
              <radialGradient id="node-fill" cx="35%" cy="30%" r="80%">
                <stop offset="0" stopColor="#2a2520" />
                <stop offset="1" stopColor="#0d0b0a" />
              </radialGradient>
            </defs>

            <g fill="none">
              {edges.map((e, i) => {
                const A = byId[e.a];
                const B = byId[e.b];
                if (!A || !B) return null;
                const s = relStyle[e.type];
                const dx = B.x - A.x;
                const dy = B.y - A.y;
                const len = Math.hypot(dx, dy) || 1;
                const nx = -dy / len;
                const ny = dx / len;
                const bend = bends[i];
                const mx = (A.x + B.x) / 2 + nx * bend;
                const my = (A.y + B.y) / 2 + ny * bend;
                // Trim the line so it ends at the node's rim, not its centre.
                const ra = e.a === "kratos" ? R + 10 : R + 4;
                const rb = e.b === "kratos" ? R + 12 : R + 6;
                const ta = Math.hypot(mx - A.x, my - A.y) || 1;
                const tb = Math.hypot(B.x - mx, B.y - my) || 1;
                const x1 = A.x + ((mx - A.x) / ta) * ra;
                const y1 = A.y + ((my - A.y) / ta) * ra;
                const x2 = B.x - ((B.x - mx) / tb) * rb;
                const y2 = B.y - ((B.y - my) / tb) * rb;
                const d = `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
                const dim = focusEdges && !focusEdges.has(e);
                return (
                  <g key={`${e.a}-${e.b}-${e.type}`} opacity={dim ? 0.08 : focusEdges ? 1 : 0.72} style={{ transition: "opacity .25s" }}>
                    <path d={d} stroke={s.color} strokeWidth={s.width} strokeDasharray={s.dash} strokeLinecap="round" markerEnd={s.arrow ? `url(#arrow-${e.type})` : undefined} />
                    {s.double && <path d={d} stroke="#0a0908" strokeWidth={1.4} />}
                  </g>
                );
              })}
            </g>

            {g.nodes.map((n) => {
              const big = n.id === "kratos";
              const r = big ? R + 8 : R;
              const dim = neighbours && !neighbours.has(n.id);
              const on = focus === n.id;
              const url = `${profileBase}${n.id}/`;
              return (
                <a
                  key={n.id}
                  href={url}
                  aria-label={`${n.name}. ${n.title}. ${labels.open}`}
                  onClick={(ev) => {
                    ev.preventDefault();
                    router.push(url);
                  }}
                  onMouseEnter={() => setFocus(n.id)}
                  onFocus={() => setFocus(n.id)}
                  onBlur={() => setFocus(null)}
                  className="cursor-pointer outline-none [&:focus-visible_circle.ring]:stroke-gold-bright"
                  style={{ transition: "opacity .25s", opacity: dim ? 0.25 : 1 }}
                >
                  <circle cx={n.x} cy={n.y} r={r + 7} fill="transparent" className="ring" stroke={on ? "#e6c67e" : "transparent"} strokeWidth={1.5} strokeDasharray="3 4" />
                  <circle cx={n.x} cy={n.y} r={r} fill="url(#node-fill)" stroke={big ? "#e6c67e" : era === "norse" ? "#9cc3d5" : "#c9a45c"} strokeOpacity={big ? 1 : 0.7} strokeWidth={big ? 2 : 1.3} />
                  <g transform={`translate(${n.x - r * 0.62} ${n.y - r * 0.62})`} className={big ? "text-gold-bright" : era === "norse" ? "text-frost" : "text-gold"}>
                    <Sigil name={n.sigil} size={Math.round(r * 1.24)} />
                  </g>
                  <text x={n.x} y={n.y + r + 18} textAnchor="middle" className="fill-marble font-sans" fontSize={big ? 17 : 14} fontWeight={600} style={{ paintOrder: "stroke" }} stroke="#0a0908" strokeWidth={4} strokeLinejoin="round">
                    {n.name}
                  </text>
                </a>
              );
            })}
          </svg>
        </div>

        <aside className="panel p-5" aria-live="polite">
          {focusNode ? (
            <div>
              <p className="label text-[0.62rem] text-gold">{labels.relations}</p>
              <p className="mt-1 font-display text-2xl text-marble">{focusNode.name}</p>
              <p className="font-sans text-xs text-marble-dim">{focusNode.title}</p>
              <ul className="mt-4 space-y-2.5">
                {linked(focusNode.id).map((e) => {
                  const other = byId[e.a === focusNode.id ? e.b : e.a];
                  const outgoing = e.a === focusNode.id;
                  return (
                    <li key={`${e.a}-${e.b}-${e.type}`} className="flex gap-2 font-sans text-[0.8rem] leading-snug">
                      <LineSample type={e.type} />
                      <span>
                        <span className="text-marble-dim">{labels.dir[e.type][outgoing ? 0 : 1]}:</span>{" "}
                        <span className="text-marble">{other?.name}</span>
                        {e.note && <span className="block text-ash">{e.note}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="font-sans text-sm leading-relaxed text-marble-dim">{labels.hint}</p>
          )}
        </aside>
      </div>

      <details className="panel mt-8 p-5">
        <summary className="cursor-pointer font-sans text-sm font-semibold text-gold-bright">{labels.list}</summary>
        <div className="mt-5 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {types.map((t) => {
            const list = g.edges.filter((e) => e.type === t.id);
            return (
              <div key={t.id}>
                <p className="flex items-center gap-2 font-sans text-xs font-bold uppercase tracking-[0.12em] text-marble">
                  <LineSample type={t.id} />
                  {t.name}
                </p>
                {list.length ? (
                  <ul className="mt-2 space-y-1.5 font-sans text-[0.8rem] text-marble-dim">
                    {list.map((e) => (
                      <li key={`${e.a}-${e.b}`}>
                        <a href={`${profileBase}${e.a}/`} className="text-marble hover:text-gold-bright">
                          {byId[e.a]?.name}
                        </a>
                        {t.id === "parent" || t.id === "killed" ? " → " : " — "}
                        <a href={`${profileBase}${e.b}/`} className="text-marble hover:text-gold-bright">
                          {byId[e.b]?.name}
                        </a>
                        {e.note && <span className="block text-ash">{e.note}</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 font-sans text-xs text-ash">{labels.none}</p>
                )}
              </div>
            );
          })}
        </div>
      </details>
    </div>
  );
}
