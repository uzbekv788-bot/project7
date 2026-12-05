"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { formatPriceFrom } from "@/lib/format";
import { MaskReveal } from "@/components/fx/MaskReveal";
import { useSpotlight } from "@/components/fx/useSpotlight";
import type { Service } from "@/lib/content/types";

const EASE = [0.22, 1, 0.36, 1] as const;

export function Services({ services }: { services: Service[] }) {
  const reduce = useReducedMotion();
  const grid = useRef<HTMLUListElement>(null);
  useSpotlight(grid);
  const categories = useMemo(
    () => Array.from(new Set(services.map((s) => s.category))),
    [services],
  );
  const [active, setActive] = useState<string>("Все");
  const visible = active === "Все" ? services : services.filter((s) => s.category === active);

  return (
    <section id="services" className="scroll-mt-20 border-y border-line bg-card">
      <div className="mx-auto max-w-[1240px] px-[clamp(20px,4vw,48px)] py-20 md:py-28">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <MaskReveal
            text="Цены на работы"
            className="display text-[clamp(34px,4.4vw,56px)] text-ink"
          />
          <p className="max-w-[26rem] text-[15px] leading-[23px] text-ink-2">
            Работа без запчастей. Точную сумму пишем в заказ-наряд после диагностики.
          </p>
        </div>

        <LayoutGroup>
          <div
            role="tablist"
            aria-label="Категории услуг"
            className="-mx-5 mt-10 flex gap-1 overflow-x-auto border-b border-line px-5 md:mx-0 md:px-0"
          >
            {["Все", ...categories].map((c) => {
              const selected = c === active;
              return (
                <button
                  key={c}
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActive(c)}
                  className={`relative h-12 shrink-0 px-4 text-[15px] transition-colors duration-150 ${
                    selected ? "text-ink" : "text-ink-3 hover:text-ink"
                  }`}
                >
                  {c}
                  {selected && (
                    <motion.span
                      layoutId="service-tab"
                      transition={{ duration: reduce ? 0 : 0.3, ease: EASE }}
                      className="absolute inset-x-0 -bottom-px h-[3px] bg-accent"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        <motion.ul
          ref={grid}
          layout={!reduce}
          className="spot-grid mt-8 grid grid-cols-1 overflow-hidden rounded-[4px] border-l border-t border-line sm:grid-cols-2 lg:grid-cols-3"
          data-testid="price-list"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {visible.map((s) => (
              <motion.li
                layout={!reduce}
                key={s.id}
                data-spot
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="spot-card flex min-h-[220px] flex-col border-b border-r border-line bg-card p-6"
              >
                <p className="text-[13px] text-ink-3">{s.category}</p>
                <h3 className="mt-3 font-display text-[22px] font-bold uppercase leading-[1.1] tracking-[0.03em] text-ink">
                  {s.title}
                </h3>
                <p className="mt-2 text-[14px] leading-[21px] text-ink-2">{s.description}</p>
                <div className="mt-auto flex items-baseline justify-between gap-4 pt-6">
                  <p className="tabular whitespace-nowrap font-display text-[24px] font-bold tracking-[0.02em] text-accent-ink">
                    {formatPriceFrom(s.priceFrom, s.priceTo, s.isFrom)}
                  </p>
                  <p className="whitespace-nowrap text-[13px] text-ink-3">{s.duration}</p>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      </div>
    </section>
  );
}
