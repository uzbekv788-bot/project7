"use client";

import { motion, useReducedMotion } from "motion/react";
import type { SiteSettings } from "@/lib/content/types";

const EASE = [0.22, 1, 0.36, 1] as const;

const steps = [
  { title: "Запись", text: "По телефону, в Telegram или через форму. Подберём время без очереди." },
  { title: "Диагностика", text: "Мастер смотрит машину на подъёмнике при вас и называет причину." },
  {
    title: "Заказ-наряд",
    text: "Список работ и запчастей с ценой в сумах. Подписываете — начинаем.",
  },
  {
    title: "Ремонт",
    text: "Если найдём что-то ещё, сначала позвоним. Без звонка цена не меняется.",
  },
  { title: "Выдача", text: "Показываем замену, отдаём старые детали и гарантию на работы." },
];

export function Process({ about }: { about: SiteSettings["about"] }) {
  const reduce = useReducedMotion();
  return (
    <section id="process" className="scroll-mt-16">
      <div className="mx-auto max-w-[1200px] px-5 py-20 md:px-8 md:py-28">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <div>
            <h2 className="text-[32px] font-medium leading-[1.15] tracking-[-0.02em] md:text-[40px]">
              Как проходит ремонт
            </h2>
            <p className="mt-4 max-w-[28rem] text-[16px] leading-[26px] text-ink-2">{about.text}</p>
            <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-line pt-6">
              {about.facts.map((f) => (
                <div key={f.label}>
                  <dt className="sr-only">{f.label}</dt>
                  <dd className="tabular text-[28px] font-medium leading-none text-ink">
                    {f.value}
                  </dd>
                  <dd className="mt-2 text-[13px] leading-[18px] text-ink-3">{f.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <ol className="relative">
            <span
              aria-hidden
              className="absolute bottom-6 left-[15px] top-6 w-px bg-line-strong md:left-[15px]"
            />
            <motion.span
              aria-hidden
              initial={reduce ? false : { scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 1.2, ease: EASE }}
              style={{ originY: 0 }}
              className="absolute bottom-6 left-[15px] top-6 w-px bg-accent"
            />
            {steps.map((s, i) => (
              <li key={s.title} className="relative flex gap-5 pb-8 last:pb-0">
                <span className="tabular relative z-10 grid size-8 shrink-0 place-items-center rounded-full border border-line-strong bg-bg font-mono text-[13px] text-ink">
                  {i + 1}
                </span>
                <div className="pt-1">
                  <h3 className="text-[17px] font-medium text-ink">{s.title}</h3>
                  <p className="mt-1.5 max-w-[34rem] text-[15px] leading-[22px] text-ink-2">
                    {s.text}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
