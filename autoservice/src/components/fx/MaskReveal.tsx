"use client";

import { Fragment, useRef, type ElementType } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { DUR_REVEAL, EASE_OUT, STAGGER_WORDS } from "@/lib/motion";

/**
 * Heading whose words rise from behind a mask once, when it enters the view
 * (frontend-atlas: text-effects #1, word variant). Screen readers get the plain text.
 */
export function MaskReveal({
  text,
  as: Tag = "h2",
  className = "",
  delay = 0,
  immediate = false,
}: {
  text: string;
  as?: ElementType;
  className?: string;
  delay?: number;
  immediate?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const show = immediate || inView;
  const words = text.split(" ");

  return (
    <Tag ref={ref} className={className} aria-label={text}>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span aria-hidden className="inline-block overflow-clip pb-[0.08em] align-bottom">
            <motion.span
              className="inline-block"
              initial={reduce ? { opacity: 0 } : { y: "110%" }}
              animate={show ? (reduce ? { opacity: 1 } : { y: "0%" }) : undefined}
              transition={{
                duration: reduce ? 0.4 : DUR_REVEAL,
                ease: EASE_OUT,
                delay: delay + (reduce ? 0 : i * STAGGER_WORDS),
              }}
            >
              {w}
            </motion.span>
          </span>
          {i < words.length - 1 && " "}
        </Fragment>
      ))}
    </Tag>
  );
}
