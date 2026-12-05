"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { formatPriceFrom } from "@/lib/format";
import type { Service } from "@/lib/content/types";

const EASE = [0.22, 1, 0.36, 1] as const;

export function Services({ services }: { services: Service[] }) {
  const reduce = useReducedMotion();
  const categories = useMemo(
    () => Array.from(new Set(services.map((s) => s.category))),
    [services],
  );
  const [active, setActive] = useState<string>("Все");
  const visible = active === "Все" ? services : services.filter((s) => s.category === active);

  return (
    <section id="services" className="scroll-mt-16 border-t border-line bg-card">
      <div className="mx-auto max-w-[1200px] px-5 py-20 md:px-8 md:py-28">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <h2 className="text-[32px] font-medium leading-[1.15] tracking-[-0.02em] md:text-[40px]">
              Цены на работы
            </h2>
            <p className="mt-4 max-w-[28rem] text-[16px] leading-[26px] text-ink-2">
              Цена работы без запчастей. Точную сумму пишем в заказ-наряд после диагностики, и она
              не растёт без вашего согласия.
            </p>
          </div>

          <div className="min-w-0">
            <LayoutGroup>
              <div
                role="tablist"
                aria-label="Категории услуг"
                className="-mx-5 flex gap-1 overflow-x-auto px-5 pb-1 md:mx-0 md:flex-wrap md:px-0"
              >
                {["Все", ...categories].map((c) => {
                  const selected = c === active;
                  return (
                    <button
                      key={c}
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActive(c)}
                      className={`relative h-9 shrink-0 rounded-[8px] px-3.5 text-[14px] transition-colors duration-150 ${
                        selected ? "text-white" : "text-ink-2 hover:text-ink"
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="service-tab"
                          transition={{ duration: reduce ? 0 : 0.3, ease: EASE }}
                          className="absolute inset-0 rounded-[8px] bg-ink"
                        />
                      )}
                      <span className="relative">{c}</span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>

            <motion.ul
              layout={!reduce}
              className="mt-6 border-t border-line"
              data-testid="price-list"
            >
              <AnimatePresence initial={false} mode="popLayout">
                {visible.map((s) => (
                  <motion.li
                    layout={!reduce}
                    key={s.id}
                    initial={reduce ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3, ease: EASE }}
                    className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 border-b border-line py-5"
                  >
                    <div>
                      <h3 className="text-[16px] font-medium text-ink">{s.title}</h3>
                      <p className="mt-1 text-[14px] leading-[20px] text-ink-2">{s.description}</p>
                    </div>
                    <div className="text-right">
                      <p className="tabular whitespace-nowrap text-[16px] font-medium text-ink">
                        {formatPriceFrom(s.priceFrom, s.priceTo, s.isFrom)}
                      </p>
                      <p className="mt-1 text-[13px] text-ink-3">{s.duration}</p>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          </div>
        </div>
      </div>
    </section>
  );
}
