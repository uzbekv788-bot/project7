"use client";

import Link from "next/link";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

export type SagaSceneData = {
  id: string;
  image?: { src: string; srcSet?: string; focus?: string; title: string; credit: string };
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
  const yBack = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : ["-5%", "5%"]);
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], reduce ? [1.04, 1.04, 1.04] : [1.18, 1.06, 1.1]);
  const imgOpacity = useTransform(scrollYProgress, [0.05, 0.25, 0.8, 1], reduce ? [1, 1, 1, 1] : [0.2, 1, 1, 0.3]);
  const textOpacity = useTransform(scrollYProgress, [0.15, 0.35, 0.7, 0.9], reduce ? [1, 1, 1, 1] : [0, 1, 1, 0]);
  const textY = useTransform(scrollYProgress, [0.15, 0.35], reduce ? [0, 0] : [40, 0]);

  return (
    <section ref={ref} id={s.id} aria-labelledby={`${s.id}-t`} className="relative h-[170vh] scroll-mt-0">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div aria-hidden className={`absolute inset-0 ${s.norse ? "bg-[#0b1014]" : "bg-[#120c09]"}`} />
        {s.image && (
          <motion.div className="absolute inset-[-6%]" style={{ y: yBack, scale, opacity: imgOpacity }} aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.image.src} srcSet={s.image.srcSet} sizes="100vw" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" style={{ objectPosition: s.image.focus ?? "50% 50%" }} />
          </motion.div>
        )}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,9,8,.94)_0%,rgba(10,9,8,.78)_34%,rgba(10,9,8,.2)_68%,rgba(10,9,8,.35)_100%)] max-md:bg-[linear-gradient(180deg,rgba(10,9,8,.35)_0%,rgba(10,9,8,.85)_45%,rgba(10,9,8,.95)_100%)]"
        />
        <div aria-hidden className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-obsidian to-transparent" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-obsidian to-transparent" />
        {s.image && (
          <p className="absolute bottom-5 right-[var(--edge)] z-[2] max-w-[60%] text-right font-sans text-[0.66rem] text-marble/55">
            {s.image.title} · {s.image.credit}
          </p>
        )}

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
