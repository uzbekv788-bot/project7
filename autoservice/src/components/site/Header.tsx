"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, Phone, X } from "lucide-react";
import { Logo } from "./Logo";
import { phoneHref } from "@/lib/format";

const left = [
  { href: "#services", label: "Цены" },
  { href: "#about", label: "Мастерская" },
];
const right = [
  { href: "#reviews", label: "Отзывы" },
  { href: "#contacts", label: "Контакты" },
];
const all = [...left, { href: "#process", label: "Как работаем" }, ...right];

const linkCls =
  "relative py-2 text-[15px] text-ink-2 transition-colors duration-150 hover:text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-accent-ink after:transition-transform after:duration-200 hover:after:scale-x-100";

export function Header({
  brand,
  phone,
  hours,
  telegram,
}: {
  brand: string;
  phone: string;
  hours: string;
  telegram: string;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const solid = scrolled || open;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-[background-color,border-color] duration-300 ease-out-soft ${
        solid
          ? "border-b border-line bg-bg/85 backdrop-blur-md"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <div
        className={`mx-auto hidden max-w-[1240px] items-center justify-between px-[clamp(20px,4vw,48px)] text-[13px] text-ink-3 transition-[height,opacity] duration-300 md:flex ${
          solid ? "h-0 overflow-hidden opacity-0" : "h-10 opacity-100"
        }`}
      >
        <span>{hours}</span>
        <span className="flex gap-6">
          <a
            href={`https://t.me/${telegram}`}
            target="_blank"
            rel="noreferrer"
            className="hover:text-ink"
          >
            Telegram @{telegram}
          </a>
          <a href={phoneHref(phone)} className="tabular hover:text-ink">
            {phone}
          </a>
        </span>
      </div>
      <div className="mx-auto grid h-16 max-w-[1240px] grid-cols-[1fr_auto_1fr] items-center px-[clamp(20px,4vw,48px)] md:h-20">
        <nav aria-label="Основная навигация" className="hidden items-center gap-8 md:flex">
          {left.map((l) => (
            <a key={l.href} href={l.href} className={linkCls}>
              {l.label}
            </a>
          ))}
        </nav>
        <a
          href="#top"
          aria-label={`${brand} — наверх`}
          className="col-start-1 justify-self-start md:col-start-2 md:justify-self-center"
        >
          <Logo brand={brand} size="lg" />
        </a>
        <div className="col-start-3 hidden items-center justify-end gap-8 md:flex">
          {right.map((l) => (
            <a key={l.href} href={l.href} className={linkCls}>
              {l.label}
            </a>
          ))}
          <a
            href="#booking"
            className="inline-flex h-10 items-center rounded-[2px] bg-accent px-4 text-[14px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-accent-strong active:scale-[0.98]"
          >
            Записаться
          </a>
        </div>
        <div className="col-start-3 flex items-center justify-end gap-1 md:hidden">
          <a
            href={phoneHref(phone)}
            aria-label={`Позвонить ${phone}`}
            className="grid size-11 place-items-center text-ink-2"
          >
            <Phone size={19} strokeWidth={1.5} />
          </a>
          <button
            type="button"
            aria-label={open ? "Закрыть меню" : "Открыть меню"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="grid size-11 place-items-center text-ink"
          >
            {open ? <X size={22} strokeWidth={1.5} /> : <Menu size={22} strokeWidth={1.5} />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            aria-label="Мобильная навигация"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="border-t border-line px-5 pb-6 md:hidden"
          >
            {all.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="flex h-14 items-center border-b border-line font-display text-[20px] font-bold uppercase tracking-[0.04em] text-ink"
              >
                {l.label}
              </a>
            ))}
            <a
              href="#booking"
              onClick={() => setOpen(false)}
              className="mt-5 flex h-12 items-center justify-center rounded-[2px] bg-accent text-[15px] font-medium text-white"
            >
              Записаться на сервис
            </a>
            <p className="tabular mt-4 text-center text-[14px] text-ink-3">{phone}</p>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
