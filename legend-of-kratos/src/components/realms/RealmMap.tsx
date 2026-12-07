"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { setSearchParams, useSearchParam } from "@/lib/client-hooks";
import { ImageUnavailable, MediaFigure } from "@/components/MediaFigure";
import type { MediaItem } from "@/data/types";
import type { Locale } from "@/lib/i18n";

export type MapGame = "gow2018" | "ragnarok";
type Access = "explorable" | "optional" | "story" | "unreachable";
type Counts = Partial<Record<string, number>>;

export type MapLoc = {
  id: string;
  name: string;
  official: string;
  games: MapGame[];
  x: number;
  y: number;
  kind: "hub" | "region" | "landmark";
  description: string;
  detail: Partial<Record<MapGame, string>>;
  events: { id: string; title: string }[];
  characters: { id: string; name: string }[];
  enemies: string[];
  facts: string[];
  connections: string[];
  counts: Partial<Record<MapGame, Counts>>;
  valkyrie?: { game: MapGame; name: string };
  images: MediaItem[];
};

export type RealmInfo = {
  id: string;
  name: string;
  norse: string;
  kind: string;
  myth: string;
  description: Partial<Record<MapGame, string>>;
  access: Record<MapGame, Access>;
  limits: Record<MapGame, string>;
  tone: { base: string; accent: string; glow: string };
  realmCounts: Partial<Record<MapGame, Counts>>;
  events: { id: string; title: string }[];
  images: MediaItem[];
};

export type CollectibleInfo = {
  key: string;
  name: Record<MapGame, string>;
  total: Record<MapGame, number | null>;
  perRegion: Record<MapGame, boolean>;
  note: Partial<Record<MapGame, string>>;
};

export type MapLabels = Record<
  | "game2018"
  | "gameRagnarok"
  | "schematic"
  | "schematicLong"
  | "zoomIn"
  | "zoomOut"
  | "reset"
  | "hint"
  | "locations"
  | "location"
  | "realm"
  | "story"
  | "characters"
  | "enemies"
  | "facts"
  | "images"
  | "connected"
  | "collectibles"
  | "layers"
  | "verified"
  | "noPositions"
  | "totalOnly"
  | "wholeRealm"
  | "realmTotal"
  | "gameTotal"
  | "region"
  | "close"
  | "about"
  | "myth"
  | "events"
  | "noLocations"
  | "imageUnavailable"
  | "imageUnavailableBody"
  | "official"
  | "officialName"
  | "valkyrie"
  | "hub"
  | "regionKind"
  | "landmark"
  | "access"
  | "inGame"
  | "notInGame"
  | "showOnMap"
  | "noneHere",
  string
> & { accessLabel: Record<Access, string> };

const W = 1000;
const H = 640;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function RealmMap({
  realm,
  locs,
  collectibles,
  labels,
  locale,
  basePath,
}: {
  realm: RealmInfo;
  locs: MapLoc[];
  collectibles: CollectibleInfo[];
  labels: MapLabels;
  locale: Locale;
  basePath: { history: string; characters: string };
}) {
  const defaultGame: MapGame = realm.access.gow2018 === "unreachable" ? "ragnarok" : "gow2018";
  const [layers, setLayers] = useState<Set<string>>(new Set());
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; sx: number; sy: number; vx: number; vy: number; moved: boolean } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; k: number } | null>(null);

  const byId = useMemo(() => Object.fromEntries(locs.map((l) => [l.id, l])), [locs]);

  // The URL (?game=, ?loc=) is the single source of truth, so deep links from search and other pages just work.
  const gameParam = useSearchParam("game");
  const locParam = useSearchParam("loc");
  const sel = locParam && byId[locParam] ? locParam : null;
  let game: MapGame = gameParam === "gow2018" || gameParam === "ragnarok" ? gameParam : defaultGame;
  if (sel && !byId[sel].games.includes(game)) game = byId[sel].games[0];
  const shown = useMemo(() => locs.filter((l) => l.games.includes(game)), [locs, game]);
  const selected = sel ? byId[sel] : null;

  const choose = useCallback(
    (id: string | null, focusPanel = false) => {
      setSearchParams({ game, loc: id });
      if (id && focusPanel) requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: false }));
    },
    [game],
  );

  const switchGame = (g: MapGame) => {
    const keep = sel && byId[sel]?.games.includes(g) ? sel : null;
    setLayers(new Set());
    setSearchParams({ game: g, loc: keep });
  };

  /* ---------- zoom & pan ---------- */
  const clamp = useCallback((k: number, x: number, y: number) => {
    const kk = Math.min(4, Math.max(1, k));
    const minX = W - W * kk;
    const minY = H - H * kk;
    return { k: kk, x: Math.min(0, Math.max(minX, x)), y: Math.min(0, Math.max(minY, y)) };
  }, []);
  const zoomAt = useCallback(
    (factor: number, cx = W / 2, cy = H / 2) =>
      setView((v) => {
        const k = Math.min(4, Math.max(1, v.k * factor));
        const x = cx - ((cx - v.x) / v.k) * k;
        const y = cy - ((cy - v.y) / v.k) * k;
        return clamp(k, x, y);
      }),
    [clamp],
  );
  const toSvg = (clientX: number, clientY: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H };
  };

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = toSvg(e.clientX, e.clientY);
      zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, p.x, p.y);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), k: view.k };
      drag.current = null;
      return;
    }
    drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = toSvg((a.x + b.x) / 2, (a.y + b.y) / 2);
      const target = pinch.current.k * (d / pinch.current.d);
      setView((v) => {
        const k = Math.min(4, Math.max(1, target));
        return clamp(k, mid.x - ((mid.x - v.x) / v.k) * k, mid.y - ((mid.y - v.y) / v.k) * k);
      });
      return;
    }
    const dr = drag.current;
    if (!dr || dr.id !== e.pointerId) return;
    const r = svgRef.current!.getBoundingClientRect();
    const dx = ((e.clientX - dr.sx) / r.width) * W;
    const dy = ((e.clientY - dr.sy) / r.height) * H;
    if (Math.abs(dx) + Math.abs(dy) > 4) {
      if (!dr.moved) svgRef.current?.setPointerCapture(e.pointerId);
      dr.moved = true;
    }
    if (dr.moved) setView((v) => clamp(v.k, dr.vx + dx, dr.vy + dy));
  };
  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (drag.current?.id === e.pointerId) {
      const moved = drag.current.moved;
      drag.current = null;
      if (moved) {
        // Swallow the click that follows a drag.
        const stop = (ev: Event) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        window.addEventListener("click", stop, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 0);
      }
    }
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = 60;
    if (e.key === "+" || e.key === "=") zoomAt(1.25);
    else if (e.key === "-" || e.key === "_") zoomAt(1 / 1.25);
    else if (e.key === "0") setView({ k: 1, x: 0, y: 0 });
    else if (e.key === "ArrowLeft") setView((v) => clamp(v.k, v.x + step, v.y));
    else if (e.key === "ArrowRight") setView((v) => clamp(v.k, v.x - step, v.y));
    else if (e.key === "ArrowUp") setView((v) => clamp(v.k, v.x, v.y + step));
    else if (e.key === "ArrowDown") setView((v) => clamp(v.k, v.x, v.y - step));
    else if (e.key === "Escape") choose(null);
    else return;
    e.preventDefault();
  };

  /* ---------- background terrain (deterministic per realm) ---------- */
  // Land masses follow the verified layout of the places themselves: each place and each route between
  // two places is drawn as land, then merged and roughened into coastlines.
  const seed = useMemo(() => Math.floor(hash(realm.id)() * 1000), [realm.id]);
  const land = useMemo(() => shown.map((l) => ({ id: l.id, x: l.x, y: l.y, r: l.kind === "hub" ? 92 : l.kind === "region" ? 72 : 46 })), [shown]);

  const edges = useMemo(() => {
    const out: [MapLoc, MapLoc][] = [];
    const seen = new Set<string>();
    for (const l of shown)
      for (const c of l.connections) {
        const o = byId[c];
        if (!o || !o.games.includes(game)) continue;
        const key = [l.id, c].sort().join("|");
        if (seen.has(key)) continue;
        seen.add(key);
        out.push([l, o]);
      }
    return out;
  }, [shown, byId, game]);

  const regionCols = collectibles.filter((c) => c.total[game] !== null && c.perRegion[game]);
  const totalsOnly = collectibles.filter((c) => c.total[game] !== null && !c.perRegion[game]);
  const countFor = (l: MapLoc, key: string) => l.counts[game]?.[key] ?? 0;
  const realmLevel = realm.realmCounts[game];
  const rowsWithCounts = shown.filter((l) => regionCols.some((c) => countFor(l, c.key) > 0));
  const realmSum = (key: string) => (realmLevel?.[key] ?? 0) + shown.reduce((s, l) => s + countFor(l, key), 0);
  const tone = realm.tone;
  const gameName = game === "gow2018" ? labels.game2018 : labels.gameRagnarok;
  const accessible = realm.access[game];
  const kindLabel = { hub: labels.hub, region: labels.regionKind, landmark: labels.landmark };

  return (
    <div>
      {/* Game toggle + access banner */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-stretch">
        <div role="radiogroup" aria-label={labels.inGame} className="flex shrink-0 gap-2">
          {(["gow2018", "ragnarok"] as MapGame[]).map((g) => (
            <button
              key={g}
              type="button"
              role="radio"
              aria-checked={game === g}
              onClick={() => switchGame(g)}
              className={`chip !min-h-11 !px-4 ${game === g ? "" : ""}`}
              data-active={game === g}
            >
              {g === "gow2018" ? labels.game2018 : labels.gameRagnarok}
            </button>
          ))}
        </div>
        <div className={`flex flex-1 flex-col justify-center border-l-2 px-4 py-2 font-sans text-sm sm:flex-row sm:items-center sm:gap-4 ${accessible === "unreachable" ? "border-blood/70 bg-crimson/10" : accessible === "story" ? "border-ember/70 bg-ember/5" : "border-rune/70 bg-rune/5"}`}>
          <span className="label shrink-0 text-[0.66rem] text-marble">
            {labels.access}: {labels.accessLabel[accessible]}
          </span>
          <span className="text-marble-dim">{realm.limits[game]}</span>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        {/* MAP */}
        <div className="min-w-0">
          <div className="relative overflow-hidden border border-frost/20" style={{ background: tone.base }}>
            <p className="pointer-events-none absolute bottom-3 left-4 z-10 font-display text-[0.7rem] uppercase tracking-[0.22em] text-parchment/70">
              {labels.schematic}
            </p>
            <div className="absolute right-3 top-3 z-10 flex flex-col gap-1">
              <button type="button" onClick={() => zoomAt(1.3)} aria-label={labels.zoomIn} className="grid h-10 w-10 place-items-center border border-frost/30 bg-obsidian/80 text-lg text-ice hover:border-frost">
                +
              </button>
              <button type="button" onClick={() => zoomAt(1 / 1.3)} aria-label={labels.zoomOut} className="grid h-10 w-10 place-items-center border border-frost/30 bg-obsidian/80 text-lg text-ice hover:border-frost">
                −
              </button>
              <button type="button" onClick={() => setView({ k: 1, x: 0, y: 0 })} aria-label={labels.reset} className="grid h-10 w-10 place-items-center border border-frost/30 bg-obsidian/80 text-ice hover:border-frost">
                <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                  <path d="M4 10a6 6 0 1 0 2-4.5M4 3v3.5h3.5" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {shown.length === 0 ? (
              <div className="grid aspect-[1000/640] place-items-center p-8 text-center">
                <div className="max-w-md">
                  <p className="label text-ember">{labels.accessLabel[accessible]}</p>
                  <p className="mt-3 text-marble-dim">{labels.noLocations}</p>
                  <p className="mt-2 font-sans text-sm text-ash">{realm.limits[game]}</p>
                  {realm.access[game === "gow2018" ? "ragnarok" : "gow2018"] !== "unreachable" && (
                    <button type="button" className="btn btn-ghost mt-6" onClick={() => switchGame(game === "gow2018" ? "ragnarok" : "gow2018")}>
                      {game === "gow2018" ? labels.gameRagnarok : labels.game2018}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <svg
                ref={svgRef}
                viewBox={`0 0 ${W} ${H}`}
                className="block aspect-[1000/640] w-full cursor-grab touch-none select-none active:cursor-grabbing"
                role="application"
                aria-roledescription={labels.schematic}
                aria-label={`${realm.name} — ${labels.schematicLong}`}
                tabIndex={0}
                onKeyDown={onKey}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              >
                <defs>
                  <radialGradient id="rm-glow">
                    <stop offset="0" stopColor={tone.glow} stopOpacity=".22" />
                    <stop offset="1" stopColor={tone.glow} stopOpacity="0" />
                  </radialGradient>
                  <pattern id="rm-waves" width="46" height="18" patternUnits="userSpaceOnUse">
                    <path d="M2 12q9-7 18 0t18 0" fill="none" stroke={tone.accent} strokeOpacity=".07" strokeWidth="1.1" />
                  </pattern>
                  <filter id="rm-land" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur in="SourceGraphic" stdDeviation="20" result="soft" />
                    <feColorMatrix in="soft" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 30 -12" result="solid" />
                    <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="3" seed={seed} result="noise" />
                    <feDisplacementMap in="solid" in2="noise" scale="34" xChannelSelector="R" yChannelSelector="G" />
                  </filter>
                  <filter id="rm-coast" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur in="SourceGraphic" stdDeviation="20" result="soft" />
                    <feColorMatrix in="soft" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 30 -12" result="solid" />
                    <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="3" seed={seed} result="noise" />
                    <feDisplacementMap in="solid" in2="noise" scale="34" xChannelSelector="R" yChannelSelector="G" result="shape" />
                    <feMorphology in="shape" operator="erode" radius="1.6" result="inner" />
                    <feComposite in="shape" in2="inner" operator="out" />
                  </filter>
                  <filter id="rm-paper">
                    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed} />
                    <feColorMatrix type="matrix" values="0 0 0 0 0.93  0 0 0 0 0.88  0 0 0 0 0.78  0 0 0 0.09 0" />
                  </filter>
                  <radialGradient id="rm-vignette" cx="50%" cy="50%" r="70%">
                    <stop offset=".55" stopColor="#000" stopOpacity="0" />
                    <stop offset="1" stopColor="#000" stopOpacity=".55" />
                  </radialGradient>
                </defs>
                <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
                  <rect width={W} height={H} fill={tone.base} />
                  <rect width={W} height={H} fill="url(#rm-waves)" />
                  {[0, 1].map((layer) => (
                    <g key={layer} filter={layer ? "url(#rm-coast)" : "url(#rm-land)"} opacity={layer ? 0.55 : 0.2}>
                      {edges.map(([a, b]) => (
                        <line key={`${a.id}-${b.id}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={layer ? tone.glow : "#d9c9a3"} strokeWidth="54" strokeLinecap="round" />
                      ))}
                      {land.map((c) => (
                        <circle key={c.id} cx={c.x} cy={c.y} r={c.r} fill={layer ? tone.glow : "#d9c9a3"} />
                      ))}
                    </g>
                  ))}
                  {shown.map((l) => (
                    <circle key={`g-${l.id}`} cx={l.x} cy={l.y} r={l.kind === "hub" ? 130 : l.kind === "region" ? 90 : 50} fill="url(#rm-glow)" />
                  ))}
                  {edges.map(([a, b]) => {
                    const on = sel === a.id || sel === b.id;
                    const mx = (a.x + b.x) / 2 + (a.y - b.y) * 0.12;
                    const my = (a.y + b.y) / 2 + (b.x - a.x) * 0.12;
                    return (
                      <path
                        key={`${a.id}-${b.id}`}
                        d={`M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`}
                        fill="none"
                        stroke={on ? tone.glow : tone.accent}
                        strokeOpacity={on ? 0.9 : 0.35}
                        strokeWidth={(on ? 2.4 : 1.4) / Math.sqrt(view.k)}
                        strokeDasharray={on ? undefined : "6 6"}
                      />
                    );
                  })}
                  {shown.map((l) => {
                    const on = sel === l.id;
                    const linked = selected?.connections.includes(l.id);
                    const r = l.kind === "hub" ? 13 : l.kind === "region" ? 9 : 6;
                    const s = 1 / Math.sqrt(view.k);
                    const showLabel = l.kind !== "landmark" || view.k >= 1.6 || on || linked;
                    const badges = [...layers].map((k) => ({ k, n: countFor(l, k) })).filter((b) => b.n > 0);
                    return (
                      <g
                        key={l.id}
                        transform={`translate(${l.x} ${l.y}) scale(${s})`}
                        role="button"
                        tabIndex={0}
                        aria-pressed={on}
                        aria-label={`${l.name} (${kindLabel[l.kind]})`}
                        className="cursor-pointer outline-none [&:focus-visible_.ring]:opacity-100"
                        onClick={(e) => {
                          e.stopPropagation();
                          choose(on ? null : l.id, true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            e.stopPropagation();
                            choose(on ? null : l.id, true);
                          }
                        }}
                      >
                        <circle r={r + 14} fill="transparent" />
                        <circle className="ring opacity-0 transition-opacity" r={r + 7} fill="none" stroke="#e6c67e" strokeWidth="2" />
                        {on && <circle r={r + 6} fill="none" stroke={tone.glow} strokeWidth="2" />}
                        {l.kind === "landmark" ? (
                          <rect x={-r} y={-r} width={r * 2} height={r * 2} transform="rotate(45)" fill={on ? tone.glow : "#0a0908"} stroke={tone.glow} strokeWidth="1.6" />
                        ) : (
                          <>
                            <circle r={r} fill={on ? tone.glow : "#0a0908"} stroke={linked ? "#e6c67e" : tone.glow} strokeWidth={l.kind === "hub" ? 2.4 : 1.8} />
                            {l.kind === "hub" && <circle r={r - 6} fill={on ? "#0a0908" : tone.glow} />}
                          </>
                        )}
                        {showLabel && (
                          <text
                            y={-r - 10}
                            textAnchor="middle"
                            className="font-display"
                            fontSize={l.kind === "hub" ? 17 : l.kind === "region" ? 14.5 : 13}
                            letterSpacing={l.kind === "landmark" ? 0.3 : 1.2}
                            fill={on ? "#fff" : "#ede6d8"}
                            stroke="#0a0908"
                            strokeWidth="4"
                            paintOrder="stroke"
                          >
                            {l.name}
                          </text>
                        )}
                        {badges.length > 0 && (
                          <g transform={`translate(${r + 6} ${r - 2})`}>
                            {badges.map((b, i) => (
                              <g key={b.k} transform={`translate(${i * 26} 0)`}>
                                <rect x="0" y="-9" width="24" height="18" rx="2" fill="#e6c67e" />
                                <text x="12" y="4" textAnchor="middle" fontSize="11" fontWeight="800" fill="#160f06" className="font-sans">
                                  {b.n}
                                </text>
                              </g>
                            ))}
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
                <rect width={W} height={H} filter="url(#rm-paper)" pointerEvents="none" />
                <rect width={W} height={H} fill="url(#rm-vignette)" pointerEvents="none" />
                <g pointerEvents="none" fill="none" stroke={tone.accent}>
                  <rect x="10" y="10" width={W - 20} height={H - 20} strokeOpacity=".35" />
                  <rect x="16" y="16" width={W - 32} height={H - 32} strokeOpacity=".14" />
                </g>
                <g pointerEvents="none" transform={`translate(${W - 64} ${H - 70})`} stroke={tone.glow} fill="none" opacity=".6">
                  <circle r="26" strokeOpacity=".5" />
                  <path d="M0-34 5-5 0 0-5-5Z" fill={tone.glow} />
                  <path d="M0 34 5 5 0 0-5 5Z" />
                  <path d="M-34 0-5-5 0 0-5 5ZM34 0 5-5 0 0 5 5Z" strokeOpacity=".7" />
                  <text y="-40" textAnchor="middle" fontSize="12" fill={tone.glow} stroke="none" className="font-display">
                    {locale === "ru" ? "С" : "N"}
                  </text>
                </g>
              </svg>
            )}
          </div>
          <p className="mt-2 font-sans text-xs text-ash">
            {labels.hint} · {labels.schematicLong}
          </p>

          {/* Layers */}
          <section aria-labelledby="rm-layers" className="mt-8">
            <h3 id="rm-layers" className="eyebrow mb-3">
              {labels.layers} · {labels.collectibles}
            </h3>
            <div role="group" aria-labelledby="rm-layers" className="flex flex-wrap gap-2">
              {collectibles
                .filter((c) => c.total[game] !== null)
                .map((c) => {
                  const can = c.perRegion[game] && shown.length > 0;
                  const on = layers.has(c.key);
                  return (
                    <button
                      key={c.key}
                      type="button"
                      className="chip disabled:cursor-not-allowed disabled:opacity-45"
                      aria-pressed={on}
                      disabled={!can}
                      title={can ? undefined : labels.totalOnly}
                      onClick={() =>
                        setLayers((s) => {
                          const n = new Set(s);
                          if (n.has(c.key)) n.delete(c.key);
                          else n.add(c.key);
                          return n;
                        })
                      }
                    >
                      {c.name[game]}
                      {can && <span className="opacity-70">{realmSum(c.key)}</span>}
                    </button>
                  );
                })}
            </div>
            <p className="mt-3 max-w-3xl font-sans text-xs leading-relaxed text-ash">{labels.noPositions}</p>
          </section>
        </div>

        {/* PANEL */}
        <div ref={panelRef} tabIndex={-1} className="panel-frost h-fit p-6 outline-none xl:sticky xl:top-[calc(var(--header-h)+1rem)] xl:max-h-[calc(100dvh-var(--header-h)-2rem)] xl:overflow-y-auto" aria-live="polite">
          {selected ? (
            <article aria-labelledby="rm-loc-title">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="label text-[0.64rem] text-frost">
                    {kindLabel[selected.kind]} · {realm.name}
                  </p>
                  <h3 id="rm-loc-title" className="mt-1 font-display text-3xl leading-tight text-marble">
                    {selected.name}
                  </h3>
                  {selected.official !== selected.name && (
                    <p className="font-sans text-xs text-ash">
                      {labels.officialName}: {selected.official}
                    </p>
                  )}
                </div>
                <button type="button" onClick={() => choose(null)} aria-label={labels.close} className="grid h-10 w-10 shrink-0 place-items-center text-marble-dim hover:text-gold-bright">
                  <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                    <path d="M4 4l12 12M16 4 4 16" />
                  </svg>
                </button>
              </div>
              <p className="mt-2 flex flex-wrap gap-1.5">
                {selected.games.map((g) => (
                  <span key={g} className="border border-frost/30 px-2 py-0.5 font-sans text-[0.66rem] text-frost">
                    {g === "gow2018" ? labels.game2018 : labels.gameRagnarok}
                  </span>
                ))}
              </p>
              <p className="mt-4 text-marble">{selected.description}</p>
              {selected.detail[game] && <p className="mt-3 text-[0.95rem] text-marble-dim">{selected.detail[game]}</p>}

              {selected.events.length > 0 && (
                <div className="mt-6">
                  <p className="label mb-2 text-[0.64rem] text-gold">{labels.story}</p>
                  <ul className="space-y-1">
                    {selected.events.map((e) => (
                      <li key={e.id}>
                        <Link href={`${basePath.history}#${e.id}`} className="text-[0.95rem] text-marble-dim underline decoration-gold/30 underline-offset-2 hover:text-gold-bright">
                          {e.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {selected.characters.length > 0 && (
                <div className="mt-6">
                  <p className="label mb-2 text-[0.64rem] text-gold">{labels.characters}</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {selected.characters.map((c) => (
                      <li key={c.id}>
                        <Link href={`${basePath.characters}${c.id}/`} className="chip !min-h-8 !px-2.5 !py-1 !text-[0.7rem]">
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {(selected.enemies.length > 0 || (selected.valkyrie && selected.valkyrie.game === game)) && (
                <div className="mt-6">
                  <p className="label mb-2 text-[0.64rem] text-gold">{labels.enemies}</p>
                  <ul className="space-y-1 text-[0.95rem] text-marble-dim">
                    {selected.enemies.map((e) => (
                      <li key={e}>— {e}</li>
                    ))}
                    {selected.valkyrie && selected.valkyrie.game === game && (
                      <li>
                        — {labels.valkyrie}: {selected.valkyrie.name}
                      </li>
                    )}
                  </ul>
                </div>
              )}
              {selected.facts.length > 0 && (
                <div className="mt-6">
                  <p className="label mb-2 text-[0.64rem] text-gold">{labels.facts}</p>
                  <ul className="space-y-2 text-[0.95rem] text-marble-dim">
                    {selected.facts.map((f) => (
                      <li key={f} className="border-l-2 border-frost/40 pl-3">
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-6">
                <p className="label mb-2 text-[0.64rem] text-gold">{labels.collectibles}</p>
                {regionCols.some((c) => countFor(selected, c.key) > 0) ? (
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-1 font-sans text-sm">
                    {regionCols
                      .filter((c) => countFor(selected, c.key) > 0)
                      .map((c) => (
                        <li key={c.key} className="flex justify-between gap-2 border-b border-frost/10 py-1 text-marble-dim">
                          <span>{c.name[game]}</span>
                          <span className="font-bold text-gold-bright">{countFor(selected, c.key)}</span>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="font-sans text-sm text-ash">{regionCols.length ? labels.noneHere : labels.totalOnly}</p>
                )}
              </div>
              {selected.connections.filter((c) => byId[c]?.games.includes(game)).length > 0 && (
                <div className="mt-6">
                  <p className="label mb-2 text-[0.64rem] text-gold">{labels.connected}</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {selected.connections
                      .filter((c) => byId[c]?.games.includes(game))
                      .map((c) => (
                        <li key={c}>
                          <button type="button" className="chip !min-h-8 !px-2.5 !py-1 !text-[0.7rem]" onClick={() => choose(c, true)}>
                            {byId[c].name}
                          </button>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
              <div className="mt-6">
                <p className="label mb-2 text-[0.64rem] text-gold">{labels.images}</p>
                {selected.images.length > 0 ? (
                  <div className="space-y-5">
                    {selected.images.slice(0, 3).map((m) => (
                      <MediaFigure key={m.id} item={m} locale={locale} small aspect="aspect-[16/10]" />
                    ))}
                  </div>
                ) : (
                  <div className="aspect-[16/10] border border-gold/15 bg-basalt">
                    <ImageUnavailable locale={locale} />
                  </div>
                )}
              </div>
            </article>
          ) : (
            <div>
              <p className="label text-[0.64rem] text-frost">
                {labels.about} · {gameName}
              </p>
              <h3 className="mt-1 font-display text-3xl text-marble">{realm.name}</h3>
              <p className="font-sans text-xs text-ash">
                {realm.norse} · {realm.kind}
              </p>
              {realm.description[game] && <p className="mt-4 text-marble">{realm.description[game]}</p>}
              <div className="mt-6 border-t border-frost/15 pt-5">
                <p className="label mb-2 text-[0.64rem] text-parchment">{labels.myth}</p>
                <p className="text-[0.95rem] text-marble-dim">{realm.myth}</p>
              </div>
              {realm.events.length > 0 && (
                <div className="mt-6">
                  <p className="label mb-2 text-[0.64rem] text-gold">{labels.events}</p>
                  <ul className="space-y-1">
                    {realm.events.map((e) => (
                      <li key={e.id}>
                        <Link href={`${basePath.history}#${e.id}`} className="text-[0.95rem] text-marble-dim underline decoration-gold/30 underline-offset-2 hover:text-gold-bright">
                          {e.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {shown.length > 0 && (
                <div className="mt-6">
                  <p className="label mb-2 text-[0.64rem] text-gold">
                    {labels.locations} ({shown.length})
                  </p>
                  <ul className="flex flex-wrap gap-1.5">
                    {shown.map((l) => (
                      <li key={l.id}>
                        <button type="button" className="chip !min-h-8 !px-2.5 !py-1 !text-[0.7rem]" onClick={() => choose(l.id, true)}>
                          {l.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-8">
                <p className="label mb-2 text-[0.64rem] text-gold">{labels.images}</p>
                {realm.images.length > 0 ? (
                  <div className="space-y-6">
                    {realm.images.slice(0, 3).map((m) => (
                      <MediaFigure key={m.id} item={m} locale={locale} small aspect="aspect-[16/10]" />
                    ))}
                  </div>
                ) : (
                  <div className="aspect-[16/10] border border-gold/15 bg-basalt">
                    <ImageUnavailable locale={locale} />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Checklist */}
      <section aria-labelledby="rm-check" className="mt-16">
        <h2 id="rm-check" className="font-display text-3xl text-marble">
          {labels.verified}
        </h2>
        <p className="mt-2 max-w-3xl font-sans text-sm text-marble-dim">
          {gameName} · {realm.name}
        </p>
        {regionCols.length > 0 && (rowsWithCounts.length > 0 || realmLevel) ? (
          <div className="mt-6 overflow-x-auto border border-frost/15">
            <table className="w-full min-w-[640px] border-collapse font-sans text-sm">
              <caption className="sr-only">{labels.verified}</caption>
              <thead>
                <tr className="bg-basalt text-left">
                  <th scope="col" className="label px-4 py-3 text-[0.64rem] text-ash">
                    {labels.region}
                  </th>
                  {regionCols.map((c) => (
                    <th key={c.key} scope="col" className="label px-3 py-3 text-right text-[0.64rem] text-ash">
                      {c.name[game]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rowsWithCounts.map((l) => (
                  <tr key={l.id} className="border-t border-frost/10">
                    <th scope="row" className="px-4 py-2 text-left font-normal">
                      <button type="button" className="text-marble hover:text-gold-bright" onClick={() => { choose(l.id); svgRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }}>
                        {l.name}
                      </button>
                    </th>
                    {regionCols.map((c) => (
                      <td key={c.key} className={`px-3 py-2 text-right tabular-nums ${countFor(l, c.key) ? "text-marble" : "text-ash/50"}`}>
                        {countFor(l, c.key) || "—"}
                      </td>
                    ))}
                  </tr>
                ))}
                {realmLevel && Object.keys(realmLevel).length > 0 && (
                  <tr className="border-t border-frost/10">
                    <th scope="row" className="px-4 py-2 text-left font-normal italic text-marble-dim">
                      {labels.wholeRealm}
                    </th>
                    {regionCols.map((c) => (
                      <td key={c.key} className="px-3 py-2 text-right tabular-nums text-marble">
                        {realmLevel[c.key] ?? "—"}
                      </td>
                    ))}
                  </tr>
                )}
                <tr className="border-t-2 border-frost/30 bg-basalt">
                  <th scope="row" className="label px-4 py-3 text-left text-[0.64rem] text-frost">
                    {labels.realmTotal}
                  </th>
                  {regionCols.map((c) => (
                    <td key={c.key} className="px-3 py-3 text-right font-bold tabular-nums text-gold-bright">
                      {realmSum(c.key)}
                    </td>
                  ))}
                </tr>
                <tr className="border-t border-frost/10">
                  <th scope="row" className="label px-4 py-2 text-left text-[0.64rem] text-ash">
                    {labels.gameTotal}
                  </th>
                  {regionCols.map((c) => (
                    <td key={c.key} className="px-3 py-2 text-right tabular-nums text-ash">
                      {c.total[game]}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-6 font-sans text-sm text-ash">{labels.totalOnly}</p>
        )}
        {totalsOnly.length > 0 && (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {totalsOnly.map((c) => (
              <li key={c.key} className="border border-frost/15 bg-basalt/60 p-4">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-display text-lg text-marble">{c.name[game]}</span>
                  <span className="font-sans text-sm text-gold-bright">
                    {labels.gameTotal}: {c.total[game]}
                  </span>
                </p>
                <p className="mt-1 font-sans text-xs text-ash">{c.note[game] ?? labels.totalOnly}</p>
              </li>
            ))}
          </ul>
        )}
        {regionCols.some((c) => c.note[game]) && (
          <ul className="mt-4 space-y-1 font-sans text-xs text-ash">
            {regionCols
              .filter((c) => c.note[game])
              .map((c) => (
                <li key={c.key}>
                  * {c.name[game]}: {c.note[game]}
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}
