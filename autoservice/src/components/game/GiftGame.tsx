"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Copy, Gift, Loader2, RotateCcw, X } from "lucide-react";
import {
  H,
  LEVELS,
  W,
  createState,
  discountFor,
  steer,
  step,
  toNext,
  type State,
} from "@/lib/game/engine";
import { loadPromo, savePromo, type SavedPromo } from "@/lib/game/promo";
import { EASE_OUT } from "@/lib/motion";
import { drawFrame } from "./draw";

type Phase = "intro" | "countdown" | "play" | "paused" | "over";
type Toast = { id: number; text: string; strong?: boolean };
type Claim =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "done"; promo: SavedPromo; upgraded: boolean }
  | { state: "error"; message: string };

const BEST_KEY = "usta-gift-best";
const fmt = (n: number) => Math.floor(n).toLocaleString("ru-RU");
const kmh = (pxPerS: number) => Math.round(pxPerS / 5);

export function GiftGame({ onClose }: { onClose: () => void }) {
  const reduce = useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<State>(createState());
  const raf = useRef(0);
  const fx = useRef({ shake: 0, flash: 0 });
  const dialog = useRef<HTMLDivElement>(null);

  const [phase, setPhase] = useState<Phase>("intro");
  const [count, setCount] = useState(3);
  const [hud, setHud] = useState({ score: 0, speed: 0, level: 0 });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [best, setBest] = useState(0);
  const [saved, setSaved] = useState<SavedPromo | null>(null);
  const [claim, setClaim] = useState<Claim>({ state: "idle" });
  const [result, setResult] = useState({ score: 0, seconds: 0 });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSaved(loadPromo());
    setBest(Number(localStorage.getItem(BEST_KEY) ?? 0) || 0);
  }, []);

  const toast = useCallback((text: string, strong = false) => {
    const id = Math.random();
    setToasts((t) => [...t.slice(-1), { id, text, strong }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), strong ? 2600 : 1200);
  }, []);

  /* ---------- rendering ---------- */

  const paint = useCallback((t: number) => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(c.clientWidth * dpr);
    const h = Math.round(c.clientHeight * dpr);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    ctx.setTransform(w / W, 0, 0, h / H, 0, 0);
    drawFrame(ctx, game.current, t, fx.current);
  }, []);

  useEffect(() => {
    paint(0);
    const onResize = () => paint(performance.now() / 1000);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [paint]);

  /* ---------- game over ---------- */

  const finish = useCallback(
    async (s: State) => {
      const score = Math.floor(s.score);
      const seconds = s.t;
      setResult({ score, seconds });
      setPhase("over");
      if (score > best) {
        setBest(score);
        localStorage.setItem(BEST_KEY, String(score));
      }
      const won = discountFor(score);
      const have = loadPromo();
      if (!won) return setClaim({ state: "idle" });
      if (have && have.discount >= won) {
        return setClaim({ state: "done", promo: have, upgraded: false });
      }
      setClaim({ state: "loading" });
      try {
        const res = await fetch("/api/promo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ score, seconds }),
        });
        const data = (await res.json()) as SavedPromo & { error?: string };
        if (!res.ok) throw new Error(data.error ?? "Не удалось получить промокод");
        const promo = { code: data.code, discount: data.discount };
        savePromo(promo);
        setSaved(promo);
        setClaim({ state: "done", promo, upgraded: true });
      } catch (e) {
        setClaim({
          state: "error",
          message: e instanceof Error ? e.message : "Не удалось получить промокод",
        });
      }
    },
    [best],
  );

  /* ---------- loop ---------- */

  const loop = useCallback(() => {
    let last = performance.now();
    const tick = (now: number) => {
      const s = game.current;
      let dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // small fixed sub-steps keep collisions exact at high speed
      while (dt > 0 && !s.over) {
        const d = Math.min(dt, 1 / 120);
        dt -= d;
        for (const e of step(s, d)) {
          if (e.type === "speedup") toast(`Быстрее · ${kmh(e.speed)} км/ч`);
          if (e.type === "level") {
            const next = LEVELS[e.level + 1];
            toast(
              `Скидка ${e.discount}% ваша!${next ? ` Дальше сложнее, до ${next.discount}%: ${fmt(next.at)}` : " Это максимум"}`,
              true,
            );
          }
          if (e.type === "crash" && !reduce) fx.current = { shake: 14, flash: 1 };
        }
      }
      fx.current.shake *= 0.86;
      fx.current.flash *= 0.9;
      paint(now / 1000);
      setHud({ score: s.score, speed: s.speed, level: s.level });
      if (s.over) {
        // let the crash read for a moment
        const until = now + 650;
        const settle = (n: number) => {
          fx.current.shake *= 0.86;
          fx.current.flash *= 0.9;
          paint(n / 1000);
          if (n < until) raf.current = requestAnimationFrame(settle);
          else void finish(s);
        };
        raf.current = requestAnimationFrame(settle);
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [finish, paint, reduce, toast]);

  const start = useCallback(
    (fresh: boolean) => {
      cancelAnimationFrame(raf.current);
      if (fresh) {
        game.current = createState();
        fx.current = { shake: 0, flash: 0 };
        setClaim({ state: "idle" });
        setCopied(false);
        setToasts([]);
      }
      setHud({ score: game.current.score, speed: game.current.speed, level: game.current.level });
      paint(0);
      setPhase("countdown");
      setCount(3);
    },
    [paint],
  );

  // 3-2-1, then drive
  useEffect(() => {
    if (phase !== "countdown") return;
    if (count === 0) {
      setPhase("play");
      loop();
      return;
    }
    const id = setTimeout(() => setCount((c) => c - 1), 450);
    return () => clearTimeout(id);
  }, [phase, count, loop]);

  // pause when the tab is hidden
  useEffect(() => {
    const onHide = () => {
      if (document.hidden && phase === "play") {
        cancelAnimationFrame(raf.current);
        setPhase("paused");
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [phase]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  /* ---------- input ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      const left = e.key === "ArrowLeft" || e.code === "KeyA";
      const right = e.key === "ArrowRight" || e.code === "KeyD";
      if (phase === "play" && (left || right)) {
        e.preventDefault();
        if (!e.repeat) steer(game.current, left ? -1 : 1);
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        if (phase === "intro" || phase === "over") {
          e.preventDefault();
          start(true);
        } else if (phase === "paused") {
          e.preventDefault();
          start(false);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, onClose, start]);

  const onPointer = (e: React.PointerEvent) => {
    if (phase === "paused") return start(false);
    if (phase !== "play") return;
    const r = e.currentTarget.getBoundingClientRect();
    steer(game.current, e.clientX - r.left < r.width / 2 ? -1 : 1);
  };

  // lock page scroll and keep focus inside while open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const back = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      back?.focus?.();
    };
  }, []);

  const next = toNext(hud.score);
  const won = discountFor(result.score);
  const short = toNext(result.score);

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex items-stretch justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gift-title"
        tabIndex={-1}
        data-testid="gift-game"
        className="relative flex w-full flex-col overflow-hidden bg-card outline-none sm:h-auto sm:w-auto sm:rounded-[4px] sm:border sm:border-line-strong sm:shadow-[0_24px_60px_rgb(0_0_0/.5)]"
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3">
          <h2 id="gift-title" className="display flex items-center gap-2 text-[18px] text-ink">
            <Gift size={18} strokeWidth={1.75} className="text-accent-ink" />
            Дорога к скидке
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть игру"
            className="grid size-9 place-items-center rounded-[2px] text-ink-2 transition-colors hover:bg-raised hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid flex-1 place-items-center bg-bg sm:flex-none sm:bg-transparent">
          <div className="relative aspect-[9/16] w-full max-w-[calc((100svh-57px)*0.5625)] sm:h-[min(640px,calc(100svh-140px))] sm:w-auto sm:max-w-none">
            <canvas
              ref={canvas}
              onPointerDown={onPointer}
              className="block size-full touch-none select-none"
              aria-label="Игровое поле: машина объезжает препятствия"
              data-testid="gift-canvas"
            />

            {/* HUD */}
            {(phase === "play" || phase === "countdown" || phase === "paused") && (
              <div className="pointer-events-none absolute inset-x-0 top-0 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p
                      className="tabular font-mono text-[22px] font-semibold leading-none text-ink"
                      data-testid="gift-score"
                    >
                      {fmt(hud.score)}
                    </p>
                    <p className="mt-1 text-[12px] text-ink-3">очков</p>
                  </div>
                  <div className="text-right">
                    <p className="tabular font-mono text-[15px] leading-none text-ink-2">
                      {kmh(hud.speed)} км/ч
                    </p>
                    <p className="mt-1 text-[12px] text-ink-3">
                      {hud.level ? `скидка ${LEVELS[hud.level].discount}%` : "без скидки"}
                    </p>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="flex gap-1">
                    {LEVELS.slice(1).map((l, i) => {
                      const fill =
                        hud.level > i
                          ? 1
                          : hud.level === i && next
                            ? Math.max(0, next.progress)
                            : 0;
                      return (
                        <div key={l.discount} className="h-1 flex-1 overflow-hidden bg-white/10">
                          <div
                            className="h-full origin-left bg-accent"
                            style={{ transform: `scaleX(${fill})` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-[12px] text-ink-2">
                    {next ? `до ${next.discount}%: ${fmt(next.left)}` : "максимальная скидка 15%"}
                  </p>
                </div>
              </div>
            )}

            {/* toasts */}
            <div className="pointer-events-none absolute inset-x-0 top-[38%] flex flex-col items-center gap-2 px-4">
              <AnimatePresence>
                {toasts.map((t) => (
                  <motion.p
                    key={t.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25, ease: EASE_OUT }}
                    className={
                      t.strong
                        ? "rounded-[2px] bg-accent px-3 py-2 text-center text-[15px] font-medium text-white shadow-[0_12px_30px_rgb(0_0_0/.4)]"
                        : "rounded-[2px] bg-black/55 px-2.5 py-1 text-[13px] text-ink-2"
                    }
                  >
                    {t.text}
                  </motion.p>
                ))}
              </AnimatePresence>
            </div>

            {phase === "countdown" && count > 0 && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <motion.p
                  key={count}
                  initial={{ opacity: 0, scale: 1.4 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, ease: EASE_OUT }}
                  className="display text-[88px] text-ink"
                >
                  {count}
                </motion.p>
              </div>
            )}

            {phase === "paused" && (
              <button
                type="button"
                onClick={() => start(false)}
                className="absolute inset-0 grid place-items-center bg-black/60 text-[16px] text-ink"
              >
                Пауза. Нажмите, чтобы продолжить
              </button>
            )}

            {/* intro */}
            {phase === "intro" && (
              <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-bg via-bg/95 to-bg/40 p-5">
                <p className="text-[15px] leading-[22px] text-ink-2">
                  Объезжайте конусы, ямы и машины. Каждые 5&nbsp;секунд скорость растёт, а после
                  каждой скидки дорога становится плотнее: машины перестраиваются, препятствия идут
                  сериями.
                </p>
                <ul className="mt-4 divide-y divide-line border-y border-line">
                  {LEVELS.slice(1).map((l) => (
                    <li key={l.discount} className="flex items-baseline justify-between py-2">
                      <span className="display text-[20px] text-ink">−{l.discount}%</span>
                      <span className="tabular font-mono text-[14px] text-ink-2">
                        от {fmt(l.at)} очков
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 flex items-center gap-2 text-[13px] text-ink-3">
                  <ArrowLeft size={14} />
                  <ArrowRight size={14} />
                  <span>или A / D. На телефоне касайтесь левой или правой половины.</span>
                </p>
                {saved && (
                  <p className="mt-3 text-[13px] text-ink-2">
                    Ваша скидка сейчас {saved.discount}% ·{" "}
                    <span className="font-mono">{saved.code}</span>. Можно сыграть ещё и поднять её.
                  </p>
                )}
                {best > 0 && <p className="mt-1 text-[13px] text-ink-3">Ваш рекорд: {fmt(best)}</p>}
                <button
                  type="button"
                  onClick={() => start(true)}
                  className="mt-5 inline-flex h-12 items-center justify-center rounded-[2px] bg-accent px-5 text-[15px] font-medium text-white transition-colors hover:bg-accent-strong"
                  data-testid="gift-start"
                >
                  Поехали
                </button>
              </div>
            )}

            {/* result */}
            {phase === "over" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3 }}
                className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-bg via-bg/95 to-bg/50 p-5"
                data-testid="gift-result"
              >
                <p className="text-[13px] text-ink-3">Авария. Результат</p>
                <p className="tabular display mt-1 text-[44px] leading-none text-ink">
                  {fmt(result.score)}
                </p>
                <p className="mt-1 text-[13px] text-ink-3">
                  {result.seconds.toFixed(1)} с за рулём · рекорд{" "}
                  {fmt(Math.max(best, result.score))}
                </p>

                {won === 0 ? (
                  <p className="mt-4 text-[15px] leading-[22px] text-ink-2">
                    До скидки 5% не хватило {fmt(short?.left ?? 0)} очков. Проезжайте дольше:
                    скорость растёт, но первые 40 секунд дорога спокойнее.
                  </p>
                ) : claim.state === "loading" ? (
                  <p className="mt-4 flex items-center gap-2 text-[15px] text-ink-2">
                    <Loader2 size={16} className="animate-spin" /> Выпускаем промокод
                  </p>
                ) : claim.state === "error" ? (
                  <p className="mt-4 text-[15px] text-negative" role="alert">
                    {claim.message}
                  </p>
                ) : claim.state === "done" ? (
                  <div className="mt-4">
                    <p className="text-[15px] leading-[22px] text-ink-2">
                      {claim.upgraded
                        ? `Ваша скидка ${claim.promo.discount}% на ремонт. Код закреплён за вами и уже вставлен в форму записи.`
                        : `Эта поездка на ${won}%, а у вас уже есть ${claim.promo.discount}%. Код тот же.`}
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <p
                        className="flex-1 rounded-[2px] border border-accent/50 bg-accent-soft px-3 py-2.5 text-center font-mono text-[18px] tracking-[0.06em] text-ink"
                        data-testid="gift-code"
                      >
                        {claim.promo.code}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(claim.promo.code).then(
                            () => setCopied(true),
                            () => {},
                          );
                        }}
                        aria-label="Скопировать код"
                        className="grid size-12 place-items-center rounded-[2px] border border-line-strong text-ink-2 hover:text-ink"
                      >
                        {copied ? <Check size={18} /> : <Copy size={18} />}
                      </button>
                    </div>
                    {claim.promo.discount < 15 && (
                      <p className="mt-2 text-[13px] text-ink-3">
                        Следующая скидка {claim.promo.discount + 5}% от{" "}
                        {fmt(LEVELS.find((l) => l.discount === claim.promo.discount + 5)!.at)}{" "}
                        очков.
                      </p>
                    )}
                  </div>
                ) : null}

                <div className="mt-5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => start(true)}
                    className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[2px] border border-line-strong px-4 text-[15px] text-ink transition-colors hover:bg-raised"
                    data-testid="gift-retry"
                  >
                    <RotateCcw size={16} /> Ещё раз
                  </button>
                  {claim.state === "done" && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setTimeout(() => {
                          document
                            .getElementById("booking")
                            ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
                        }, 50);
                      }}
                      className="inline-flex h-12 flex-1 items-center justify-center rounded-[2px] bg-accent px-4 text-[15px] font-medium text-white transition-colors hover:bg-accent-strong"
                    >
                      Записаться −{claim.promo.discount}%
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
