"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MaskReveal } from "@/components/fx/MaskReveal";
import { media } from "@/lib/media";
import { EASE_OUT } from "@/lib/motion";

const steps = [
  {
    title: "Запись",
    text: "По телефону, в Telegram или через форму. Подберём время без очереди и запишем госномер.",
    image: "still-plate.jpg",
    alt: "Узбекский госномер 01 A 777 AA крупным планом",
  },
  {
    title: "Диагностика",
    text: "Компьютер читает ошибки, мастер смотрит машину на подъёмнике при вас и называет причину.",
    image: "still-diag.jpg",
    alt: "Планшет диагностики: графики датчиков и тахометр",
  },
  {
    title: "Заказ-наряд",
    text: "Список работ и запчастей с ценой в сумах. Подписываете — начинаем, не раньше.",
    image: "still-lift.jpg",
    alt: "Машина на подъёмнике под лампами бокса",
  },
  {
    title: "Ремонт",
    text: "Если найдём что-то ещё, сначала позвоним. Без вашего согласия цена не меняется.",
    image: "still-brake.jpg",
    alt: "Тормозной диск и синий суппорт, искры от шлифовки",
  },
  {
    title: "Выдача",
    text: "Показываем замену, отдаём старые детали и гарантию на работы. Дальше — по Ташкенту.",
    image: "still-drive.jpg",
    alt: "Седан уезжает по ночному Ташкенту мимо телебашни",
  },
];

/**
 * Sticky split scrollytelling (frontend-atlas: scroll-gsap #10, CSS sticky so there is no layout shift):
 * steps scroll on the right, the frame on the left stays put and swaps to the step at the viewport centre.
 */
export function Process() {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step));
        });
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const step = steps[active];

  return (
    <section id="process" className="scroll-mt-20">
      <div className="mx-auto max-w-[1240px] px-[clamp(20px,4vw,48px)] py-20 md:py-28">
        <MaskReveal
          text="Как проходит ремонт"
          className="display text-[clamp(34px,4.4vw,56px)] text-ink"
        />
        <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
          {/* sticky frame, desktop only */}
          <div className="hidden lg:block">
            <div className="sticky top-[18svh]">
              <div className="relative aspect-[16/10] overflow-clip rounded-[4px] border border-line bg-card">
                <AnimatePresence initial={false}>
                  {}
                  <motion.img
                    key={step.image}
                    src={media(step.image)}
                    alt={step.alt}
                    className="absolute inset-0 size-full object-cover"
                    initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.05 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduce ? 0.2 : 0.8, ease: EASE_OUT }}
                  />
                </AnimatePresence>
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-[linear-gradient(transparent,rgb(9_12_18/0.85))] p-5">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={step.title}
                      initial={reduce ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.35, ease: EASE_OUT }}
                      className="font-display text-[22px] font-bold uppercase tracking-[0.04em] text-ink"
                    >
                      {step.title}
                    </motion.p>
                  </AnimatePresence>
                  <p className="tabular font-display text-[15px] font-bold tracking-[0.06em] text-ink-2">
                    {active + 1} / {steps.length}
                  </p>
                </div>
              </div>
              {/* progress: one segment per step */}
              <div className="mt-4 grid grid-cols-5 gap-1.5" aria-hidden>
                {steps.map((s, i) => (
                  <span key={s.title} className="h-[3px] overflow-clip bg-line-strong">
                    <motion.span
                      className="block h-full origin-left bg-accent"
                      animate={{ scaleX: i <= active ? 1 : 0 }}
                      transition={{ duration: reduce ? 0 : 0.5, ease: EASE_OUT }}
                    />
                  </span>
                ))}
              </div>
            </div>
          </div>

          <ol className="border-t border-line lg:border-t-0">
            {steps.map((s, i) => (
              <li
                key={s.title}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                data-step={i}
                data-active={i === active || undefined}
                className="grid grid-cols-[44px_1fr] gap-x-4 border-b border-line py-8 transition-opacity duration-500 lg:min-h-[46svh] lg:content-center lg:border-b-0 lg:py-0 lg:opacity-35 lg:data-[active]:opacity-100"
              >
                <span className="tabular font-display text-[28px] font-bold leading-[34px] text-accent-ink">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-display text-[26px] font-bold uppercase leading-[34px] tracking-[0.03em] text-ink">
                    {s.title}
                  </h3>
                  <p className="mt-2 max-w-[30rem] text-[16px] leading-[25px] text-ink-2">
                    {s.text}
                  </p>
                  {/* mobile: the picture sits inline */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={media(s.image)}
                    alt={s.alt}
                    loading="lazy"
                    className="mt-5 aspect-[16/10] w-full rounded-[4px] border border-line object-cover lg:hidden"
                  />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
