"use client";

import { useEffect, useRef } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { EASE_OUT } from "@/lib/motion";

/** Brand name set edge to edge of the footer, rising once into view (frontend-atlas: text-effects #14) */
export function FitWordmark({ text }: { text: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLSpanElement>(null);
  const inView = useInView(wrap, { once: true, amount: 0.5 });
  const reduce = useReducedMotion();

  useEffect(() => {
    const box = wrap.current;
    const el = word.current;
    if (!box || !el) return;
    const fit = () => {
      el.style.fontSize = "100px";
      const ratio = box.clientWidth / el.scrollWidth;
      el.style.fontSize = `${Math.floor(100 * ratio * 100) / 100}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    void document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, [text]);

  return (
    <div ref={wrap} aria-hidden className="overflow-clip">
      <motion.span
        ref={word}
        className="block whitespace-nowrap font-display font-bold uppercase leading-[0.82] tracking-[0.02em] text-[#1a2130]"
        initial={reduce ? false : { y: "100%" }}
        animate={inView ? { y: "0%" } : undefined}
        transition={{ duration: 1.4, ease: EASE_OUT }}
      >
        {text}
      </motion.span>
    </div>
  );
}
