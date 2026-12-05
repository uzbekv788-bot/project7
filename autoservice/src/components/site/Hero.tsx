"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { Pause, Play } from "lucide-react";
import { MaskReveal } from "@/components/fx/MaskReveal";
import type { SiteSettings } from "@/lib/content/types";
import { typo } from "@/lib/format";
import { media } from "@/lib/media";

const EASE = [0.22, 1, 0.36, 1] as const;

export function Hero({ settings }: { settings: SiteSettings }) {
  const reduce = useReducedMotion();
  const video = useRef<HTMLVideoElement>(null);
  const section = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);

  // the film drifts closer and the copy lifts away as the hero scrolls out (transform/opacity only)
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });
  const videoScale = useTransform(scrollYProgress, [0, 1], [1, 1.12]);
  const copyY = useTransform(scrollYProgress, [0, 1], [0, -80]);
  const copyOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (reduce || paused) v.pause();
    else void v.play().catch(() => {});
  }, [reduce, paused]);

  const rise = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.7, ease: EASE, delay },
        };

  return (
    <section
      ref={section}
      id="top"
      className="relative isolate flex min-h-[640px] items-end overflow-hidden md:min-h-svh"
    >
      <motion.video
        ref={video}
        style={reduce ? undefined : { scale: videoScale }}
        className="absolute inset-0 -z-20 size-full object-cover"
        poster={media("hero-poster.jpg")}
        autoPlay={!reduce}
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden
        data-testid="hero-video"
      >
        <source src={media("hero.webm")} type="video/webm" />
        <source src={media("hero.mp4")} type="video/mp4" />
      </motion.video>
      {/* legibility: darker at the bottom-left where the text sits */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(9_12_18/0.55)_0%,rgb(9_12_18/0.1)_35%,rgb(9_12_18/0.55)_70%,var(--color-bg)_100%),linear-gradient(90deg,rgb(9_12_18/0.7)_0%,rgb(9_12_18/0)_60%)]"
      />

      <motion.div
        style={reduce ? undefined : { y: copyY, opacity: copyOpacity }}
        className="mx-auto w-full max-w-[1240px] px-[clamp(20px,4vw,48px)] pb-16 pt-40 md:pb-24"
      >
        <MaskReveal
          as="h1"
          immediate
          delay={0.1}
          text={typo(settings.hero.title)}
          className="display max-w-[18ch] text-[clamp(40px,5vw,76px)] text-ink"
        />
        <motion.p
          {...rise(0.55)}
          className="mt-6 max-w-[34rem] text-[17px] leading-[27px] text-ink-2"
        >
          {typo(settings.hero.subtitle)}
        </motion.p>
        <motion.div {...rise(0.65)} className="mt-9 flex flex-wrap gap-3">
          <a
            href="#booking"
            className="inline-flex h-12 items-center rounded-[2px] bg-accent px-6 text-[15px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-accent-strong active:scale-[0.98]"
          >
            {settings.hero.primaryCta}
          </a>
          <a
            href="#services"
            className="inline-flex h-12 items-center rounded-[2px] border border-line-strong px-6 text-[15px] font-medium text-ink backdrop-blur-sm transition-[background-color,border-color,transform] duration-150 hover:border-ink-3 hover:bg-white/5 active:scale-[0.98]"
          >
            {settings.hero.secondaryCta}
          </a>
        </motion.div>
        <motion.p {...rise(0.75)} className="mt-10 text-[14px] text-ink-3">
          {settings.contacts.address}
        </motion.p>
      </motion.div>

      {/* WCAG 2.2.2: a looping background film gets a pause control */}
      <button
        type="button"
        onClick={() => setPaused((v) => !v)}
        aria-label={paused ? "Включить видео" : "Остановить видео"}
        aria-pressed={paused}
        className="absolute bottom-6 left-[clamp(20px,4vw,48px)] grid size-11 place-items-center rounded-[2px] border border-line-strong text-ink-2 backdrop-blur-sm transition-colors duration-150 hover:border-ink-3 hover:text-ink md:bottom-[92px] md:left-auto md:right-[calc(clamp(20px,4vw,48px)-10px)]"
      >
        {paused ? <Play size={16} strokeWidth={1.5} /> : <Pause size={16} strokeWidth={1.5} />}
      </button>

      <a
        href="#order"
        aria-label="Прокрутить вниз"
        className="absolute bottom-36 right-[clamp(20px,4vw,48px)] hidden h-28 w-6 justify-center md:flex"
      >
        <span aria-hidden className="absolute inset-y-0 w-px bg-line-strong" />
        <motion.span
          aria-hidden
          className="absolute top-0 size-2.5 rounded-full bg-accent-ink"
          animate={reduce ? undefined : { y: [0, 100, 100], opacity: [1, 1, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: EASE, times: [0, 0.8, 1] }}
        />
      </a>
    </section>
  );
}
