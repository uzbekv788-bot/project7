"use client";

import Link from "next/link";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { ArtBack, ArtFront, ArtMid, type ArtId } from "./SagaArt";

export type SagaSceneData = {
  id: string;
  art: ArtId;
  index: number;
  eyebrow: string;
  title: string;
  body: string[];
  games: string[];
  link?: { href: string; label: string };
  norse: boolean;
};

export function SagaScene({ s, total }: { s: SagaSceneData; total: number }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const yBack = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : ["-6%", "6%"]);
  const yMid = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : ["10%", "-10%"]);
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], reduce ? [1, 1, 1] : [1.08, 1, 1.04]);
  const textOpacity = useTransform(scrollYProgress, [0.15, 0.35, 0.7, 0.9], reduce ? [1, 1, 1, 1] : [0, 1, 1, 0]);
  const textY = useTransform(scrollYProgress, [0.15, 0.35], reduce ? [0, 0] : [40, 0]);

  return (
    <section ref={ref} id={s.id} aria-labelledby={`${s.id}-t`} className="relative h-[170vh] scroll-mt-0">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <motion.div className="absolute inset-[-8%]" style={{ y: yBack }} aria-hidden>
          <ArtBack id={s.art} />
        </motion.div>
        <motion.div className="absolute inset-0 md:left-[16%] md:right-[-16%]" style={{ y: yMid, scale }} aria-hidden>
          <ArtMid id={s.art} />
        </motion.div>
        <ArtFront id={s.art} />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,9,8,.92)_0%,rgba(10,9,8,.65)_38%,transparent_70%)]" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-obsidian to-transparent" />

        <motion.div className="container-wide relative z-[2] flex h-full items-center" style={{ opacity: textOpacity, y: textY }}>
          <div className="max-w-xl">
            <p className={`eyebrow ${s.norse ? "!text-frost" : ""}`}>
              {String(s.index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")} · {s.eyebrow}
            </p>
            <h2 id={`${s.id}-t`} className="mt-4 font-display text-[clamp(2.6rem,6vw,5rem)] leading-[0.98] text-marble">
              {s.title}
            </h2>
            <div className="mt-6 space-y-4 text-lg leading-relaxed text-marble-dim">
              {s.body.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <p className="mt-6 flex flex-wrap gap-2">
              {s.games.map((g) => (
                <span key={g} className={`border px-2 py-0.5 font-sans text-[0.68rem] ${s.norse ? "border-frost/30 text-frost" : "border-gold/30 text-gold"}`}>
                  {g}
                </span>
              ))}
            </p>
            {s.link && (
              <Link href={s.link.href} className="btn btn-ghost mt-8">
                {s.link.label}
              </Link>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/** Fixed dot rail for chapter navigation within the Saga. */
export function SagaRail({ items, label }: { items: { id: string; title: string }[]; label: string }) {
  return (
    <nav aria-label={label} className="fixed right-4 top-1/2 z-30 hidden -translate-y-1/2 lg:block">
      <ol className="flex flex-col gap-3">
        {items.map((i, n) => (
          <li key={i.id}>
            <a href={`#${i.id}`} className="group flex items-center justify-end gap-3" aria-label={`${n + 1}. ${i.title}`}>
              <span className="pointer-events-none translate-x-2 whitespace-nowrap font-sans text-[0.7rem] text-marble-dim opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100">
                {i.title}
              </span>
              <span className="block h-2.5 w-2.5 rotate-45 border border-gold/70 transition-colors group-hover:bg-gold" />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
