"use client";

import { motion, useReducedMotion } from "motion/react";
import { Clock, MapPin } from "lucide-react";
import { WorkOrder } from "./WorkOrder";
import type { SiteSettings } from "@/lib/content/types";
import { typo } from "@/lib/format";

const EASE = [0.22, 1, 0.36, 1] as const;

export function Hero({ settings }: { settings: SiteSettings }) {
  const reduce = useReducedMotion();
  const rise = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.45, ease: EASE, delay },
        };

  return (
    <section id="top" className="relative">
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-12 px-5 pb-20 pt-10 md:px-8 md:pt-16 lg:min-h-[calc(100svh-64px)] lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-24">
        <div>
          <motion.h1
            {...rise(0)}
            className="max-w-[14ch] text-[40px] font-medium leading-[1.06] tracking-[-0.02em] text-ink md:text-[60px] md:tracking-[-0.03em]"
          >
            {typo(settings.hero.title)}
          </motion.h1>
          <motion.p
            {...rise(0.06)}
            className="mt-6 max-w-[36rem] text-[18px] leading-[28px] text-ink-2"
          >
            {typo(settings.hero.subtitle)}
          </motion.p>
          <motion.div {...rise(0.12)} className="mt-9 flex flex-wrap gap-3">
            <a
              href="#booking"
              className="inline-flex h-12 items-center rounded-[10px] bg-accent px-5 text-[15px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-accent-ink active:scale-[0.98]"
            >
              {settings.hero.primaryCta}
            </a>
            <a
              href="#services"
              className="inline-flex h-12 items-center rounded-[10px] border border-line-strong bg-card px-5 text-[15px] font-medium text-ink transition-[background-color,transform] duration-150 hover:bg-raised active:scale-[0.98]"
            >
              {settings.hero.secondaryCta}
            </a>
          </motion.div>
          <motion.dl
            {...rise(0.18)}
            className="mt-12 grid max-w-[36rem] gap-3 text-[14px] text-ink-2 sm:grid-cols-2"
          >
            <div className="flex gap-2.5">
              <MapPin size={18} strokeWidth={1.5} className="mt-px shrink-0 text-ink-3" />
              <dd>{settings.contacts.address}</dd>
            </div>
            <div className="flex gap-2.5">
              <Clock size={18} strokeWidth={1.5} className="mt-px shrink-0 text-ink-3" />
              <dd>{settings.contacts.hours}</dd>
            </div>
          </motion.dl>
        </div>
        <WorkOrder order={settings.workOrder} />
      </div>
    </section>
  );
}
