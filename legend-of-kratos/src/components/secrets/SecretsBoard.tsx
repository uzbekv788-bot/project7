"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { SecretLabel } from "@/data/secrets";

export type SecretView = {
  id: string;
  label: SecretLabel;
  title: string;
  body: string;
  games: { id: string; short: string }[];
  source?: { name: string; url?: string };
  characters: { id: string; name: string }[];
};

const tone: Record<SecretLabel, { border: string; text: string; glyph: string }> = {
  confirmed: { border: "border-gold/60", text: "text-gold-bright", glyph: "✓" },
  developer: { border: "border-rune/60", text: "text-rune", glyph: "✎" },
  myth: { border: "border-parchment/50", text: "text-parchment", glyph: "Ω" },
  theory: { border: "border-ember/60", text: "text-ember", glyph: "?" },
};

export const secretOrder: SecretLabel[] = ["confirmed", "developer", "myth", "theory"];

export function SecretsBoard({
  secrets,
  labels,
  help,
  ui,
  timelineBase,
  profileBase,
}: {
  secrets: SecretView[];
  labels: Record<SecretLabel, string>;
  help: Record<SecretLabel, string>;
  ui: { all: string; filter: string; source: string; theoryWarning: string; characters: string };
  timelineBase: string;
  profileBase: string;
}) {
  const [filter, setFilter] = useState<SecretLabel | "all">("all");
  const [target, setTarget] = useState("");
  useEffect(() => {
    const sync = () => setTarget(decodeURIComponent(window.location.hash.slice(1)));
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const shown = secrets.filter((s) => filter === "all" || s.label === filter);

  return (
    <div>
      <div className="mb-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {secretOrder.map((l) => (
          <div key={l} className={`border-l-2 ${tone[l].border} bg-basalt/70 px-4 py-3`}>
            <p className={`label text-[0.66rem] ${tone[l].text}`}>
              <span aria-hidden className="mr-1.5">{tone[l].glyph}</span>
              {labels[l]}
            </p>
            <p className="mt-1.5 font-sans text-xs leading-relaxed text-marble-dim">{help[l]}</p>
          </div>
        ))}
      </div>

      <div role="group" aria-label={ui.filter} className="mb-10 flex flex-wrap gap-2">
        <button type="button" className="chip" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
          {ui.all} <span className="opacity-60">{secrets.length}</span>
        </button>
        {secretOrder.map((l) => (
          <button key={l} type="button" className="chip" aria-pressed={filter === l} onClick={() => setFilter(filter === l ? "all" : l)}>
            {labels[l]} <span className="opacity-60">{secrets.filter((s) => s.label === l).length}</span>
          </button>
        ))}
      </div>

      <div className="columns-1 gap-6 md:columns-2">
        {shown.map((s) => (
          <article
            key={s.id}
            id={s.id}
            aria-labelledby={`${s.id}-t`}
            className={`panel mb-6 break-inside-avoid scroll-mt-28 border-t-2 p-6 transition-shadow ${tone[s.label].border} ${target === s.id ? "shadow-[0_0_0_1px_rgba(230,198,126,.6)]" : ""}`}
          >
            <p className={`label text-[0.62rem] ${tone[s.label].text}`}>
              <span aria-hidden className="mr-1.5">{tone[s.label].glyph}</span>
              {labels[s.label]}
            </p>
            <h2 id={`${s.id}-t`} className="mt-2 font-display text-2xl leading-tight text-marble">
              {s.title}
            </h2>
            {s.label === "theory" && <p className="mt-3 border border-ember/30 bg-ember/5 px-3 py-2 font-sans text-xs text-ember">{ui.theoryWarning}</p>}
            <p className="mt-3 text-[0.98rem] leading-relaxed text-marble-dim">{s.body}</p>
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {s.games.map((g) => (
                <Link key={g.id} href={`${timelineBase}?game=${g.id}`} className="border border-gold/30 px-2 py-0.5 font-sans text-[0.68rem] font-semibold text-gold hover:border-gold-bright hover:text-gold-bright">
                  {g.short}
                </Link>
              ))}
              {s.characters.map((c) => (
                <Link key={c.id} href={`${profileBase}${c.id}/`} className="px-1.5 font-sans text-[0.72rem] text-marble-dim underline decoration-gold/30 underline-offset-2 hover:text-gold-bright">
                  {c.name}
                </Link>
              ))}
            </div>
            {s.source && (
              <p className="mt-4 border-t border-gold/10 pt-3 font-sans text-[0.7rem] text-ash">
                {ui.source}:{" "}
                {s.source.url ? (
                  <a href={s.source.url} target="_blank" rel="noopener noreferrer" className="underline decoration-gold/40 underline-offset-2 hover:text-gold-bright">
                    {s.source.name} ↗
                  </a>
                ) : (
                  s.source.name
                )}
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
