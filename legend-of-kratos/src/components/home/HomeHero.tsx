"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Sigil } from "@/components/Sigil";
import { HeroFallback } from "@/components/three/HeroFallback";
import { useMediaQuery, useStoredFlag, useWebGL } from "@/lib/client-hooks";

const HeroScene = dynamic(() => import("@/components/three/HeroScene"), {
  ssr: false,
  loading: () => <HeroFallback embersOn={false} />,
});


type Copy = {
  eyebrow: string;
  title: string;
  tagline: string;
  intro: string[];
  enter: string;
  secondary: string;
  secondaryHref: string;
  loading: string;
  loaded: string;
  skip: string;
  scroll: string;
  enterHref: string;
};

const INTRO_KEY = "lok-intro-seen";

/**
 * Cinematic home hero: loader → animated title → intro lines → "Enter the world"
 * with an entrance transition into the Saga. All motion respects reduced-motion.
 */
export function HomeHero({ copy }: { copy: Copy }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const webgl = useWebGL();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const seen = useStoredFlag(INTRO_KEY, "session");
  const mode: "pending" | "3d" | "static" = webgl === null ? "pending" : reducedMotion || !webgl ? "static" : "3d";
  const [sceneReady, setSceneReady] = useState(false);
  // Static mode has nothing to wait for.
  const ready = mode === "static" || sceneReady;
  const [loaderDone, setLoaderDone] = useState(false);
  const loader = !loaderDone && !seen && !reducedMotion;
  const [entering, setEntering] = useState<{ x: number; y: number } | null>(null);
  const started = useRef(0);

  useEffect(() => {
    started.current = Date.now();
    router.prefetch(copy.enterHref);
  }, [router, copy.enterHref]);

  // Dismiss the loader when the scene is ready (min 1.4s so it reads), or after 5s regardless.
  useEffect(() => {
    if (!loader) return;
    const finish = () => {
      setLoaderDone(true);
      window.setTimeout(() => (document.documentElement.dataset.introSeen = "1"), 1000);
      try {
        sessionStorage.setItem(INTRO_KEY, "1");
      } catch {}
    };
    if (ready) {
      const wait = Math.max(0, 1400 - (Date.now() - started.current));
      const t = window.setTimeout(finish, wait);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(finish, 5000);
    return () => window.clearTimeout(t);
  }, [ready, loader]);

  const enter = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      if (reduce) {
        router.push(copy.enterHref);
        return;
      }
      const r = e.currentTarget.getBoundingClientRect();
      setEntering({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      window.setTimeout(() => router.push(copy.enterHref), 1100);
    },
    [reduce, router, copy.enterHref],
  );

  const words = copy.title.split(" ");
  const offsets = words.map((_, i) => words.slice(0, i).join("").length + i);
  const showContent = !loader;

  return (
    <section className="lok-hero vignette grain relative h-[100svh] min-h-[640px] overflow-hidden" aria-labelledby="hero-title">
      <script
        // Hide the loader before first paint for visitors who already saw it this session.
        dangerouslySetInnerHTML={{
          __html: `try{if(sessionStorage.getItem("${INTRO_KEY}")==="1")document.documentElement.dataset.introSeen="1"}catch(e){}`,
        }}
      />
      <noscript>
        <style>{`.lok-loader{display:none!important}.lok-hero [style*="opacity"]{opacity:1!important;transform:none!important;filter:none!important}`}</style>
      </noscript>
      {mode === "3d" ? <HeroScene onReady={() => setSceneReady(true)} paused={!!entering} /> : <HeroFallback />}

      {/* Readability gradient */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[2] bg-[linear-gradient(180deg,rgba(10,9,8,.55)_0%,transparent_30%,transparent_55%,rgba(10,9,8,.92)_100%)]" />

      <div className="container-wide relative z-[3] flex h-full flex-col items-center justify-center pt-[var(--header-h)] text-center">
        <motion.p
          className="eyebrow"
          initial={{ opacity: 0, y: 10 }}
          animate={showContent ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 1, delay: 0.1 }}
        >
          {copy.eyebrow}
        </motion.p>

        <h1
          id="hero-title"
          aria-label={copy.title}
          className="mt-6 font-display text-[clamp(2.6rem,8vw,7.5rem)] leading-[0.95] tracking-[0.05em] text-marble [text-shadow:0_4px_60px_rgba(224,112,42,.35)]"
        >
          {words.map((word, wi) => (
            <span key={wi} className="inline-block whitespace-nowrap">
              {Array.from(word).map((ch, ci) => {
                const i = offsets[wi] + ci;
                return (
                  <motion.span
                    key={ci}
                    aria-hidden
                    className="inline-block"
                    initial={{ opacity: 0, y: 30, filter: "blur(8px)" }}
                    animate={showContent ? { opacity: 1, y: 0, filter: "blur(0px)" } : {}}
                    transition={{ duration: 1.1, delay: 0.25 + i * 0.045, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {ch}
                  </motion.span>
                );
              })}
              {wi < words.length - 1 && " "}
            </span>
          ))}
        </h1>

        <motion.div
          aria-hidden
          className="gold-rule mt-8 w-[min(28rem,70vw)]"
          initial={{ scaleX: 0 }}
          animate={showContent ? { scaleX: 1 } : {}}
          transition={{ duration: 1.4, delay: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />

        <motion.p
          className="mt-6 font-italic text-[clamp(1.25rem,2.4vw,1.75rem)] italic text-parchment"
          initial={{ opacity: 0 }}
          animate={showContent ? { opacity: 1 } : {}}
          transition={{ duration: 1.2, delay: 1.3 }}
        >
          {copy.tagline}
        </motion.p>

        <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-1 font-sans text-[0.72rem] font-semibold uppercase tracking-[0.3em] text-marble-dim">
          {copy.intro.map((line, i) => (
            <motion.li
              key={line}
              initial={{ opacity: 0, y: 8 }}
              animate={showContent ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.9, delay: 1.6 + i * 0.25 }}
            >
              {line}
            </motion.li>
          ))}
        </ul>

        <motion.div
          className="mt-10 flex flex-col items-center gap-4 sm:flex-row"
          initial={{ opacity: 0, y: 12 }}
          animate={showContent ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 1, delay: 2.3 }}
        >
          <button type="button" onClick={enter} className="btn btn-primary min-w-[16rem] px-8 py-4 text-[0.82rem]">
            {copy.enter}
          </button>
          <a href={copy.secondaryHref} className="btn btn-ghost">
            {copy.secondary}
          </a>
        </motion.div>

        <motion.a
          href="#home-intro"
          className="absolute bottom-8 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3 font-sans text-[0.65rem] font-semibold uppercase tracking-[0.35em] text-marble-dim hover:text-gold-bright"
          initial={{ opacity: 0 }}
          animate={showContent ? { opacity: 1 } : {}}
          transition={{ duration: 1, delay: 3 }}
        >
          {copy.scroll}
          <span aria-hidden className="block h-10 w-px bg-gradient-to-b from-gold to-transparent" />
        </motion.a>
      </div>

      {/* Loader */}
      <AnimatePresence>
        {loader && (
          <motion.div
            key="loader"
            className="lok-loader fixed inset-0 z-[80] flex flex-col items-center justify-center bg-obsidian"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.9, ease: [0.7, 0, 0.2, 1] } }}
            role="status"
            aria-live="polite"
          >
            <svg viewBox="0 0 64 64" width="96" height="96" className="text-gold" aria-hidden>
              <motion.g
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.6, ease: "easeInOut" }}
              >
                <motion.path d="M14 50h12M38 50h12" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8 }} />
                <motion.path
                  d="M24 50c-8-4-12-11-12-19 0-11 9-19 20-19s20 8 20 19c0 8-4 15-12 19"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.6, ease: "easeInOut" }}
                />
              </motion.g>
            </svg>
            <p className="mt-8 font-display text-2xl tracking-[0.2em] text-marble">{copy.title}</p>
            <p className="mt-3 font-sans text-xs uppercase tracking-[0.3em] text-marble-dim">{ready ? copy.loaded : copy.loading}</p>
            <div className="mt-6 h-px w-48 overflow-hidden bg-gold/15">
              <motion.div
                className="h-full bg-gradient-to-r from-crimson via-ember to-gold-bright"
                initial={{ width: "0%" }}
                animate={{ width: ready ? "100%" : "70%" }}
                transition={{ duration: ready ? 0.5 : 3.5, ease: "easeOut" }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setLoaderDone(true);
                window.setTimeout(() => (document.documentElement.dataset.introSeen = "1"), 1000);
              }}
              className="label mt-10 min-h-11 px-4 text-ash hover:text-gold-bright">
              {copy.skip}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Entrance transition */}
      <AnimatePresence>
        {entering && (
          <motion.div key="enter" className="pointer-events-none fixed inset-0 z-[85]" aria-hidden>
            <motion.div
              className="absolute rounded-full"
              style={{
                left: entering.x,
                top: entering.y,
                width: 40,
                height: 40,
                marginLeft: -20,
                marginTop: -20,
                background: "radial-gradient(circle, #fff4dc 0%, #e6c67e 25%, #e0702a 50%, #0a0908 72%)",
              }}
              initial={{ scale: 0, opacity: 1 }}
              animate={{ scale: 120 }}
              transition={{ duration: 1.1, ease: [0.7, 0, 0.2, 1] }}
            />
            <motion.div className="absolute inset-0 bg-obsidian" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45, delay: 0.7 }} />
            <Sigil name="omega" size={64} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-gold opacity-80" />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
