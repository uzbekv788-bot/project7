"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FamilyLink } from "@/data/relationships";

export type FamNode = { id: string; x: number; y: number; era: "greek" | "norse" | "both"; name: string; title?: string; profile: boolean };
export type FamEdge = { from: string; to: string; link: FamilyLink; note?: string };

const W = 136;
const H = 54;
const linkStyle: Record<FamilyLink, { color: string; width: number; dash?: string; double?: boolean }> = {
  blood: { color: "#c9a45c", width: 2 },
  marriage: { color: "#d9cdb4", width: 4.5, double: true },
  sibling: { color: "#b07a44", width: 2.2, dash: "1 6" },
};

export function FamilySample({ link }: { link: FamilyLink }) {
  const s = linkStyle[link];
  return (
    <svg width="40" height="12" viewBox="0 0 40 12" aria-hidden className="shrink-0">
      <line x1="2" y1="6" x2="38" y2="6" stroke={s.color} strokeWidth={s.width} strokeDasharray={s.dash} strokeLinecap="round" />
      {s.double && <line x1="2" y1="6" x2="38" y2="6" stroke="#0a0908" strokeWidth={1.6} />}
    </svg>
  );
}

export function FamilyTree({
  width,
  height,
  nodes,
  edges,
  profileBase,
  labels,
}: {
  width: number;
  height: number;
  nodes: FamNode[];
  edges: FamEdge[];
  profileBase: string;
  labels: { title: string; open: string; noProfile: string; greek: string; norse: string; legend: Record<FamilyLink, string>; notes: string; hint: string };
}) {
  const router = useRouter();
  const [focus, setFocus] = useState<string | null>(null);
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  // A node's blood line, both up and down, lights up together with its marriages.
  const lit = (() => {
    if (!focus) return null;
    const set = new Set<string>([focus]);
    const up = (id: string) => edges.filter((e) => e.link === "blood" && e.to === id).forEach((e) => !set.has(e.from) && (set.add(e.from), up(e.from)));
    const down = (id: string) => edges.filter((e) => e.link === "blood" && e.from === id).forEach((e) => !set.has(e.to) && (set.add(e.to), down(e.to)));
    up(focus);
    down(focus);
    edges.filter((e) => e.link !== "blood" && (e.from === focus || e.to === focus)).forEach((e) => (set.add(e.from), set.add(e.to)));
    return set;
  })();

  // A child of a married couple hangs from the middle of the marriage line,
  // so a half-sibling never looks like the child of both partners.
  const parentsOf = (id: string) => edges.filter((e) => e.link === "blood" && e.to === id).map((e) => e.from);
  const married = (a: string, b: string) => edges.some((e) => e.link === "marriage" && ((e.from === a && e.to === b) || (e.from === b && e.to === a)));
  const coupleOf = (child: string) => {
    const ps = parentsOf(child);
    return ps.length === 2 && married(ps[0], ps[1]) ? ps : null;
  };
  const marriageMid = (a: FamNode, b: FamNode) => {
    const left = a.x < b.x ? a : b;
    const right = a.x < b.x ? b : a;
    return { x: (left.x + W / 2 + right.x - W / 2) / 2, y: (left.y + right.y) / 2 };
  };
  const coupleLines = nodes
    .map((n) => ({ child: n, couple: coupleOf(n.id) }))
    .filter((c): c is { child: FamNode; couple: string[] } => Boolean(c.couple))
    .map(({ child, couple }) => {
      const m = marriageMid(byId[couple[0]], byId[couple[1]]);
      const y2 = child.y - H / 2;
      return { key: `${couple.join("+")}>${child.id}`, child: child.id, parents: couple, d: `M${m.x} ${m.y} V${y2 - 22} H${child.x} V${y2}` };
    });
  const drawn = edges.filter((e) => !(e.link === "blood" && coupleOf(e.to)));

  const path = (e: FamEdge) => {
    const a = byId[e.from];
    const b = byId[e.to];
    if (e.link === "blood") {
      const y1 = a.y + H / 2;
      const y2 = b.y - H / 2;
      const mid = y2 - 22;
      return `M${a.x} ${y1} V${mid} H${b.x} V${y2}`;
    }
    // Side-by-side partners or siblings: join the facing edges.
    const left = a.x < b.x ? a : b;
    const right = a.x < b.x ? b : a;
    if (Math.abs(a.y - b.y) < 4) return `M${left.x + W / 2} ${left.y} H${right.x - W / 2}`;
    return `M${left.x + W / 2} ${left.y} L${right.x - W / 2} ${right.y}`;
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2">
        {(["blood", "marriage", "sibling"] as FamilyLink[]).map((l) => (
          <span key={l} className="inline-flex items-center gap-2 font-sans text-xs text-marble-dim">
            <FamilySample link={l} />
            {labels.legend[l]}
          </span>
        ))}
        <span className="inline-flex items-center gap-2 font-sans text-xs text-marble-dim">
          <span aria-hidden className="h-3 w-5 border border-gold/70" /> {labels.greek}
        </span>
        <span className="inline-flex items-center gap-2 font-sans text-xs text-marble-dim">
          <span aria-hidden className="h-3 w-5 border border-frost/70" /> {labels.norse}
        </span>
        <span className="inline-flex items-center gap-2 font-sans text-xs text-marble-dim">
          <span aria-hidden className="h-3 w-5 border border-dashed border-gold/70" /> {labels.noProfile}
        </span>
      </div>
      <div className="panel overflow-x-auto">
        <p className="sticky left-0 px-4 pt-3 font-sans text-xs text-ash">{labels.hint}</p>
        <svg viewBox={`0 -10 ${width} ${height + 10}`} className="block h-auto w-full min-w-[60rem]" role="group" aria-label={labels.title} onMouseLeave={() => setFocus(null)}>
          <g fill="none">
            {coupleLines.map((c) => {
              const dim = lit && !(lit.has(c.child) && c.parents.some((p) => lit.has(p)));
              return <path key={c.key} d={c.d} stroke={linkStyle.blood.color} strokeWidth={linkStyle.blood.width} strokeLinejoin="round" style={{ opacity: dim ? 0.1 : 0.85, transition: "opacity .25s" }} />;
            })}
            {drawn.map((e) => {
              const s = linkStyle[e.link];
              const d = path(e);
              const dim = lit && !(lit.has(e.from) && lit.has(e.to));
              return (
                <g key={`${e.from}-${e.to}`} style={{ opacity: dim ? 0.1 : 0.85, transition: "opacity .25s" }}>
                  <path d={d} stroke={s.color} strokeWidth={s.width} strokeDasharray={s.dash} strokeLinecap="round" strokeLinejoin="round" />
                  {s.double && <path d={d} stroke="#0a0908" strokeWidth={1.6} />}
                </g>
              );
            })}
          </g>
          {nodes.map((n) => {
            const stroke = n.era === "norse" ? "#9cc3d5" : n.era === "both" ? "#e6c67e" : "#c9a45c";
            const dim = lit && !lit.has(n.id);
            const body = (
              <>
                <rect x={n.x - W / 2} y={n.y - H / 2} width={W} height={H} fill="#15120f" stroke={stroke} strokeOpacity={n.id === "kratos" ? 1 : 0.6} strokeWidth={n.id === "kratos" ? 2 : 1.2} strokeDasharray={n.profile ? undefined : "4 3"} />
                <text x={n.x} y={n.y - (n.title ? 3 : -5)} textAnchor="middle" className="fill-marble font-display" fontSize={n.id === "kratos" ? 20 : 17}>
                  {n.name}
                </text>
                {n.title && (
                  <text x={n.x} y={n.y + 16} textAnchor="middle" className="fill-marble-dim font-sans" fontSize={10.5}>
                    {n.title.length > 23 ? `${n.title.slice(0, 22)}…` : n.title}
                  </text>
                )}
              </>
            );
            if (!n.profile)
              return (
                <g key={n.id} role="img" aria-label={`${n.name}. ${labels.noProfile}`} onMouseEnter={() => setFocus(n.id)} style={{ opacity: dim ? 0.3 : 1, transition: "opacity .25s" }}>
                  <title>{labels.noProfile}</title>
                  {body}
                </g>
              );
            const url = `${profileBase}${n.id}/`;
            return (
              <a
                key={n.id}
                href={url}
                aria-label={`${n.name}. ${labels.open}`}
                onClick={(ev) => {
                  ev.preventDefault();
                  router.push(url);
                }}
                onMouseEnter={() => setFocus(n.id)}
                onFocus={() => setFocus(n.id)}
                onBlur={() => setFocus(null)}
                className="cursor-pointer outline-none [&:focus-visible_rect]:stroke-[3] hover:[&_rect]:fill-[#201b16]"
                style={{ opacity: dim ? 0.3 : 1, transition: "opacity .25s" }}
              >
                {body}
              </a>
            );
          })}
        </svg>
      </div>
      {edges.some((e) => e.note) && (
        <div className="mt-8">
          <p className="label text-[0.66rem] text-gold">{labels.notes}</p>
          <ul className="mt-3 grid gap-2 md:grid-cols-2">
            {edges
              .filter((e) => e.note)
              .map((e) => (
                <li key={`${e.from}-${e.to}`} className="flex gap-3 border-l border-gold/20 pl-3 font-sans text-sm text-marble-dim">
                  <FamilySample link={e.link} />
                  <span>
                    <span className="text-marble">
                      {byId[e.from].name} — {byId[e.to].name}.
                    </span>{" "}
                    {e.note}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );
}
