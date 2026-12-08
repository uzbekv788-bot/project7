"use client";

import { useEffect, type RefObject } from "react";
import { FINE_POINTER } from "@/lib/motion";

/**
 * Pointer light for a dark card grid (frontend-atlas: interactions #7).
 * Writes --x/--y on every [data-spot] child; CSS paints the glow. Mouse/trackpad only.
 */
export function useSpotlight(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia(FINE_POINTER).matches) return;
    let cards: HTMLElement[] = [];
    let rects: DOMRect[] = [];
    let frame = 0;
    let px = 0;
    let py = 0;
    const measure = () => {
      cards = Array.from(el.querySelectorAll<HTMLElement>("[data-spot]"));
      rects = cards.map((c) => c.getBoundingClientRect());
    };
    const paint = () => {
      frame = 0;
      cards.forEach((c, i) => {
        c.style.setProperty("--x", `${px - rects[i].left}px`);
        c.style.setProperty("--y", `${py - rects[i].top}px`);
      });
    };
    const onMove = (e: PointerEvent) => {
      if (!rects.length) measure();
      px = e.clientX;
      py = e.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const invalidate = () => {
      rects = [];
    };
    el.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", invalidate, { passive: true });
    window.addEventListener("resize", invalidate);
    const mo = new MutationObserver(invalidate);
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", invalidate);
      window.removeEventListener("resize", invalidate);
      mo.disconnect();
    };
  }, [ref]);
}
