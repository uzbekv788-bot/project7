"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { loadPromo, type SavedPromo } from "@/lib/game/promo";
import { GiftGame } from "./GiftGame";

/** Gift box in the brand blue with a ribbon; the lid lifts a little now and then. */
function GiftArt({ lift }: { lift: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className="size-full overflow-visible" aria-hidden>
      <ellipse cx="32" cy="58" rx="20" ry="3.5" fill="rgb(0 0 0 / .45)" />
      {/* box */}
      <rect x="11" y="28" width="42" height="28" rx="2" fill="#1f4fd6" />
      <rect x="11" y="28" width="42" height="6" fill="#173fae" />
      <rect x="28.5" y="28" width="7" height="28" fill="#edf1f7" />
      {/* lid */}
      <motion.g
        animate={lift ? { y: [-0, -7, -5, 0], rotate: [0, -6, 4, 0] } : { y: 0, rotate: 0 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      >
        <rect x="8" y="19" width="48" height="10" rx="2" fill="#2a5ff0" />
        <rect x="28.5" y="19" width="7" height="10" fill="#edf1f7" />
        {/* bow */}
        <path
          d="M32 19c-3-8-13-11-14-5-1 5 8 6 14 5Zm0 0c3-8 13-11 14-5 1 5-8 6-14 5Z"
          fill="#edf1f7"
        />
        <circle cx="32" cy="18.5" r="2.6" fill="#7fa5ff" />
      </motion.g>
    </svg>
  );
}

export function GiftLauncher() {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [lift, setLift] = useState(false);
  const [promo, setPromo] = useState<SavedPromo | null>(null);

  useEffect(() => {
    setPromo(loadPromo());
    const onPromo = (e: Event) => setPromo((e as CustomEvent<SavedPromo>).detail);
    window.addEventListener("usta:promo", onPromo);
    return () => window.removeEventListener("usta:promo", onPromo);
  }, []);

  // the lid peeks every few seconds, never for reduced motion
  useEffect(() => {
    if (reduce || open) return;
    const id = setInterval(() => {
      setLift(true);
      setTimeout(() => setLift(false), 950);
    }, 6000);
    return () => clearInterval(id);
  }, [reduce, open]);

  const label = promo ? `Ваша скидка ${promo.discount}%. Сыграть ещё` : "Игра: скидка до 15%";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        onMouseEnter={() => !reduce && setLift(true)}
        onMouseLeave={() => setLift(false)}
        aria-label={label}
        aria-haspopup="dialog"
        data-testid="gift-launcher"
        className="group fixed bottom-4 left-4 z-50 flex items-center gap-2 md:bottom-6 md:left-6"
      >
        <span className="relative block size-14 transition-transform duration-200 ease-out group-active:scale-95 md:size-16">
          <GiftArt lift={lift} />
          <span className="tabular absolute -right-1 -top-1 rounded-[2px] bg-accent px-1 text-[11px] font-semibold leading-[18px] text-white">
            {promo ? `${promo.discount}%` : "−15%"}
          </span>
        </span>
        <span className="hidden rounded-[2px] border border-line-strong bg-card/90 px-2.5 py-1.5 text-[13px] text-ink-2 opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 md:block">
          {label}
        </span>
      </button>
      <AnimatePresence>{open && <GiftGame onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}
