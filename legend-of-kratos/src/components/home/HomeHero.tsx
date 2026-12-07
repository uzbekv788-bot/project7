"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";

export type HeroSlide = { src: string; srcSet?: string; focus?: string; alt: string };
export type HeroMontage = { src: string; srcSet?: string; focus?: string; label: string };

type Copy = {
  eyebrow: string;
  title: string;
  tagline: string;
  intro: string[];
  enter: string;
  secondary: string;
  secondaryHref: string;
  scroll: string;
  enterHref: string;
};

const SLIDE_MS = 9000;
const MONTAGE_STEP = 0.62;

const embers = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  delay: (i * 0.73) % 9,
  dur: 9 + ((i * 1.3) % 7),
  drift: ((i % 5) - 2) * 18,
  size: 2 + (i % 3),
}));

/**
 * Home hero: official game environments crossfade behind the title with a slow
 * camera drift and pointer parallax. "Enter the world" plays a short flight
 * through the saga's lands before opening the Saga. Reduced motion: no drift,
 * no parallax, no montage.
 */
export function HomeHero({ copy, slides, montage }: { copy: Copy; slides: HeroSlide[]; montage: HeroMontage[] }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [entering, setEntering] = useState(false);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    router.prefetch(copy.enterHref);
  }, [router, copy.enterHref]);

  // Cycle the backgrounds; the first one fades in when it has loaded (or after 2.5 s regardless).
  useEffect(() => {
    const t = window.setTimeout(() => setLoaded(true), 2500);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    if (reduce || entering || slides.length < 2) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % slides.length), SLIDE_MS);
    return () => window.clearInterval(t);
  }, [reduce, entering, slides.length]);

  // Read the Blades of Chaos 3D model in the background, so the museum opens with it ready.
  // Starts after the hero has settled and only when the browser is idle; skipped on data saver.
  useEffect(() => {
    if (!loaded) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const start = () => void import("@/components/three/BladesViewer").then((m) => m.preloadBlades());
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (ric) {
      const id = ric(start, { timeout: 4000 });
      return () => window.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(start, 1500);
    return () => window.clearTimeout(t);
  }, [loaded]);

  // Warm the cache for the next slide and the montage once the first image is in.
  useEffect(() => {
    if (!loaded) return;
    for (const s of [...slides.slice(1), ...montage]) {
      const img = new Image();
      img.decoding = "async";
      if (s.srcSet) {
        img.sizes = "100vw";
        img.srcset = s.srcSet;
      }
      img.src = s.src;
    }
  }, [loaded, slides, montage]);

  // Pointer parallax through CSS variables (no re-render per frame).
  useEffect(() => {
    if (reduce) return;
    const el = stage.current;
    if (!el || !window.matchMedia("(pointer: fine)").matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const x = e.clientX / window.innerWidth - 0.5;
        const y = e.clientY / window.innerHeight - 0.5;
        el.style.setProperty("--px", x.toFixed(4));
        el.style.setProperty("--py", y.toFixed(4));
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, [reduce]);

  const enter = useCallback(() => {
    if (reduce || montage.length === 0) {
      router.push(copy.enterHref);
      return;
    }
    setEntering(true);
    window.setTimeout(() => router.push(copy.enterHref), (montage.length * MONTAGE_STEP + 0.9) * 1000);
  }, [reduce, router, copy.enterHref, montage.length]);

  // Short words ("О", "OF") stay on the line of the word that follows them.
  const groups: string[][] = [];
  for (const w of copy.title.split(" ")) {
    const last = groups[groups.length - 1];
    if (last && last[last.length - 1].length <= 2) last.push(w);
    else groups.push([w]);
  }
  let letter = 0;

  return (
    <section ref={stage} className="lok-hero vignette grain relative h-[100svh] min-h-[640px] overflow-hidden bg-obsidian" aria-labelledby="hero-title">
      {/* Backgrounds */}
      <div aria-hidden className="lok-parallax-bg absolute inset-[-3%]">
        {slides.map((s, i) => (
          <div
            key={s.src}
            className="absolute inset-0 transition-opacity duration-[2400ms] ease-in-out"
            style={{ opacity: loaded && i === index ? 1 : 0 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={s.src}
              srcSet={s.srcSet}
              sizes="100vw"
              alt=""
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "auto"}
              decoding="async"
              onLoad={i === 0 ? () => setLoaded(true) : undefined}
              className={`h-full w-full object-cover ${reduce ? "" : "kenburns"}`}
              style={{ objectPosition: s.focus ?? "50% 50%", animationDelay: `${-i * 7}s` }}
            />
          </div>
        ))}
      </div>

      {/* Light, embers and readability */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(60%_55%_at_50%_45%,rgba(10,9,8,.15),rgba(10,9,8,.55)_70%,rgba(10,9,8,.85))]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(180deg,rgba(10,9,8,.7)_0%,rgba(10,9,8,.1)_28%,rgba(10,9,8,.15)_60%,rgba(10,9,8,.95)_100%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] mix-blend-screen bg-[radial-gradient(40%_30%_at_50%_100%,rgba(224,112,42,.22),transparent_70%)]" />
      {!reduce && (
        <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
          {embers.map((e, i) => (
            <span
              key={i}
              className="ember"
              style={
                {
                  left: `${e.left}%`,
                  width: e.size,
                  height: e.size,
                  animationDelay: `${e.delay}s`,
                  animationDuration: `${e.dur}s`,
                  "--drift": `${e.drift}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      <div className="lok-parallax-fg container-wide relative z-[3] flex h-full flex-col items-center justify-center pt-[var(--header-h)] text-center">
        <motion.p className="eyebrow" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.2 }}>
          {copy.eyebrow}
        </motion.p>

        <h1
          id="hero-title"
          aria-label={copy.title}
          className="lok-title mt-6 flex max-w-[16ch] flex-wrap justify-center gap-x-[0.3em] gap-y-[0.05em] font-display text-[clamp(2.7rem,8.4vw,8rem)] leading-[0.98] text-marble sm:max-w-none"
        >
          {groups.map((group, gi) => (
            <span key={gi} aria-hidden className="inline-flex gap-x-[0.3em] whitespace-nowrap">
              {group.map((word, wi) => (
                <span key={wi} className="inline-flex">
                  {Array.from(word).map((ch, ci) => {
                    const i = letter++;
                    return (
                      <motion.span
                        key={ci}
                        className="inline-block"
                        initial={{ opacity: 0, y: 28, filter: "blur(10px)" }}
                        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                        transition={{ duration: 1.1, delay: 0.35 + i * 0.045, ease: [0.22, 1, 0.36, 1] }}
                      >
                        {ch}
                      </motion.span>
                    );
                  })}
                </span>
              ))}
            </span>
          ))}
        </h1>

        <motion.div
          aria-hidden
          className="gold-rule mt-8 w-[min(28rem,70vw)]"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 1.4, delay: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />

        <motion.p
          className="mt-6 font-italic text-[clamp(1.25rem,2.4vw,1.8rem)] italic text-parchment [text-shadow:0_2px_20px_rgba(0,0,0,.8)]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, delay: 1.3 }}
        >
          {copy.tagline}
        </motion.p>

        <ul className="mt-6 flex flex-wrap justify-center gap-x-7 gap-y-1 font-sans text-[0.72rem] font-semibold uppercase tracking-[0.3em] text-marble/80">
          {copy.intro.map((line, i) => (
            <motion.li key={line} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 1.6 + i * 0.25 }}>
              {line}
            </motion.li>
          ))}
        </ul>

        <motion.div
          className="mt-10 flex flex-col items-center gap-4 sm:flex-row"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 2.2 }}
        >
          <button type="button" onClick={enter} className="btn btn-primary min-w-[16rem] px-8 py-4 text-[0.82rem]">
            {copy.enter}
          </button>
          <a href={copy.secondaryHref} className="btn btn-ghost bg-obsidian/40 backdrop-blur-sm">
            {copy.secondary}
          </a>
        </motion.div>

        <motion.a
          href="#home-intro"
          className="absolute bottom-8 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3 font-sans text-[0.65rem] font-semibold uppercase tracking-[0.35em] text-marble/70 hover:text-gold-bright"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 3 }}
        >
          {copy.scroll}
          <span aria-hidden className="block h-10 w-px bg-gradient-to-b from-gold to-transparent" />
        </motion.a>
      </div>

      {/* Curtain: the page opens from black once the first image is ready. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[4] bg-obsidian transition-opacity duration-[1600ms] ease-out"
        style={{ opacity: loaded ? 0 : 1 }}
      />

      {/* "Enter the world": a short flight through the saga's lands. */}
      <AnimatePresence>
        {entering && (
          <motion.div key="enter" className="fixed inset-0 z-[85] overflow-hidden bg-obsidian" aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
            {montage.map((m, i) => (
              <motion.div
                key={m.src}
                className="absolute inset-0"
                initial={{ opacity: 0, scale: 1.32 }}
                animate={{ opacity: [0, 1, 1, 0], scale: [1.32, 1.12, 1.04, 0.98] }}
                transition={{ duration: MONTAGE_STEP * 1.6, delay: 0.15 + i * MONTAGE_STEP, ease: "easeInOut", times: [0, 0.3, 0.7, 1] }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.src} srcSet={m.srcSet} sizes="100vw" alt="" className="h-full w-full object-cover" style={{ objectPosition: m.focus ?? "50% 50%" }} />
                <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_50%,transparent,rgba(10,9,8,.75))]" />
                <motion.p
                  className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-display text-[clamp(2rem,6vw,5rem)] tracking-[0.18em] text-marble [text-shadow:0_4px_40px_rgba(0,0,0,.9)]"
                  initial={{ opacity: 0, letterSpacing: "0.4em" }}
                  animate={{ opacity: [0, 1, 0], letterSpacing: ["0.4em", "0.18em", "0.12em"] }}
                  transition={{ duration: MONTAGE_STEP * 1.6, delay: 0.15 + i * MONTAGE_STEP, ease: "easeOut" }}
                >
                  {m.label}
                </motion.p>
              </motion.div>
            ))}
            <motion.div
              className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,#fff4dc,#e6c67e_18%,#e0702a_40%,#0a0908_75%)]"
              initial={{ opacity: 0, scale: 0.2 }}
              animate={{ opacity: [0, 0.9, 0], scale: [0.2, 1.6, 3] }}
              transition={{ duration: 0.9, delay: montage.length * MONTAGE_STEP - 0.1, ease: "easeIn" }}
            />
            <motion.div
              className="absolute inset-0 bg-obsidian"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35, delay: montage.length * MONTAGE_STEP + 0.45 }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
