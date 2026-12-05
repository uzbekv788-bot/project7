"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useInView, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { Plate } from "./Plate";
import { formatNumber } from "@/lib/format";
import type { SiteSettings } from "@/lib/content/types";

const EASE = [0.22, 1, 0.36, 1] as const;
const STEP_MS = 650;

const statuses = [
  { label: "Диагностика", tone: "text-ink-2 bg-raised" },
  { label: "Согласовано с клиентом", tone: "text-accent-ink bg-accent-soft" },
  { label: "Готово к выдаче", tone: "text-white bg-positive" },
];

export function WorkOrder({ order }: { order: SiteSettings["workOrder"] }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  const lines = order.lines;
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    if (reduce) {
      setDone(lines.length);
      return;
    }
    setDone(0);
    if (!inView) return;
    const timers = lines.map((_, i) => setTimeout(() => setDone(i + 1), 700 + i * STEP_MS));
    return () => timers.forEach(clearTimeout);
  }, [lines, reduce, inView]);

  const target = lines.slice(0, done).reduce((sum, l) => sum + l.price, 0);

  useEffect(() => {
    if (reduce) {
      setTotal(target);
      return;
    }
    const controls = animate(total, target, {
      duration: 0.45,
      ease: EASE,
      onUpdate: (v) => setTotal(v),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, reduce]);

  const statusIndex = done === 0 ? 0 : done < lines.length ? 1 : 2;
  const status = statuses[statusIndex];

  return (
    <motion.div
      ref={ref}
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={inView ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
      className="relative mx-auto w-full max-w-[460px] lg:mx-0"
      data-testid="work-order"
    >
      <div
        aria-hidden
        className="absolute inset-0 translate-x-3 translate-y-3 rotate-[2.5deg] rounded-[4px] bg-[#aeb7c6] shadow-paper"
      />
      <div className="relative overflow-hidden rounded-[4px] bg-card shadow-paper">
        <div className="flex items-start justify-between gap-4 px-6 pt-6">
          <div>
            <p className="text-[13px] text-ink-3">Заказ-наряд</p>
            <p className="font-mono text-[20px] font-medium text-ink">№ {order.number}</p>
          </div>
          <Plate value={order.plate} />
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 px-6 text-[14px] text-ink-2">
          <span>{order.car}</span>
          <span className="tabular font-mono text-[13px] text-ink-3">{order.mileage}</span>
        </div>

        <div className="mx-6 mt-5 border-t border-dashed border-line-strong" />

        <ul className="px-6 py-3">
          {lines.map((line, i) => {
            const checked = i < done;
            return (
              <li key={line.title} className="flex h-11 items-center gap-3 text-[14px]">
                <span
                  className={`grid size-5 shrink-0 place-items-center rounded-[2px] border transition-[background-color,border-color] duration-200 ${
                    checked ? "border-accent bg-accent text-white" : "border-line-strong bg-card"
                  }`}
                >
                  <AnimatePresence>
                    {checked && (
                      <motion.span
                        initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.18, ease: EASE }}
                      >
                        <Check size={13} strokeWidth={2.25} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
                <span
                  className={`flex-1 transition-colors duration-200 ${checked ? "text-ink" : "text-ink-3"}`}
                >
                  {line.title}
                </span>
                <span
                  className={`tabular font-mono text-[13px] transition-colors duration-200 ${
                    checked ? "text-ink" : "text-ink-3"
                  }`}
                >
                  {formatNumber(line.price)}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="mx-6 border-t border-dashed border-line-strong" />

        <div className="flex items-end justify-between px-6 pb-6 pt-4">
          <div className="min-h-[28px]">
            <AnimatePresence mode="wait">
              <motion.span
                key={status.label}
                initial={reduce ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE }}
                className={`inline-flex h-7 items-center rounded-[2px] px-2.5 text-[13px] font-medium ${status.tone}`}
                data-testid="work-order-status"
              >
                {status.label}
              </motion.span>
            </AnimatePresence>
          </div>
          <div className="text-right">
            <p className="text-[13px] text-ink-3">Итого</p>
            <p className="tabular text-[28px] font-medium leading-none text-ink">
              {formatNumber(total)} <span className="text-[16px] text-ink-2">сум</span>
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-line bg-raised/60 px-6 py-3 text-[13px] text-ink-3">
          <span>Мастер: Бахтиёр Т.</span>
          <span>Гарантия 6 мес</span>
        </div>
      </div>
      <AnimatePresence>
        {statusIndex === 2 && (
          <motion.div
            aria-hidden
            initial={reduce ? false : { opacity: 0, scale: 1.35, rotate: -4 }}
            animate={{ opacity: 0.9, scale: 1, rotate: -12 }}
            transition={{ duration: 0.32, ease: [0.5, 0, 0.75, 0] }}
            className="pointer-events-none absolute -bottom-12 -right-2 md:-bottom-14 md:-right-12"
          >
            <Stamp />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function Stamp() {
  return (
    <svg width="112" height="112" viewBox="0 0 112 112" className="text-accent">
      <defs>
        <path id="stamp-arc" d="M56 56 m-40 0 a40 40 0 1 1 80 0 a40 40 0 1 1 -80 0" />
      </defs>
      <circle cx="56" cy="56" r="52" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="56" cy="56" r="31" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text fontSize="10.5" fontWeight="500" letterSpacing="2.2" fill="currentColor">
        <textPath href="#stamp-arc" startOffset="0">
          USTA SERVIS • ТАШКЕНТ • ОТК •
        </textPath>
      </text>
      <text x="56" y="60" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="currentColor">
        Проверено
      </text>
    </svg>
  );
}
