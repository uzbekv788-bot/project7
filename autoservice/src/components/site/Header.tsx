"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, Phone, X } from "lucide-react";
import { Logo } from "./Logo";
import { phoneHref } from "@/lib/format";

const links = [
  { href: "#services", label: "Цены" },
  { href: "#process", label: "Как работаем" },
  { href: "#reviews", label: "Отзывы" },
  { href: "#contacts", label: "Контакты" },
];

export function Header({ brand, phone }: { brand: string; phone: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-[background-color,border-color] duration-200 ease-out-soft ${
        scrolled || open
          ? "border-b border-line bg-bg/90 backdrop-blur-md"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-5 md:px-8">
        <a href="#top" aria-label={`${brand} — наверх`}>
          <Logo brand={brand} />
        </a>
        <nav aria-label="Основная навигация" className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-[15px] text-ink-2 transition-colors duration-150 hover:text-ink"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-5 md:flex">
          <a
            href={phoneHref(phone)}
            className="tabular text-[15px] text-ink transition-colors duration-150 hover:text-accent-ink"
          >
            {phone}
          </a>
          <a
            href="#booking"
            className="inline-flex h-9 items-center rounded-[9px] bg-ink px-4 text-[14px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#2a302d] active:scale-[0.98]"
          >
            Записаться
          </a>
        </div>
        <div className="flex items-center gap-1 md:hidden">
          <a
            href={phoneHref(phone)}
            aria-label={`Позвонить ${phone}`}
            className="grid size-10 place-items-center rounded-[9px] text-ink-2"
          >
            <Phone size={18} strokeWidth={1.5} />
          </a>
          <button
            type="button"
            aria-label={open ? "Закрыть меню" : "Открыть меню"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="grid size-10 place-items-center rounded-[9px] text-ink"
          >
            {open ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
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
            className="border-t border-line px-5 pb-5 md:hidden"
          >
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="flex h-12 items-center border-b border-line text-[16px] text-ink"
              >
                {l.label}
              </a>
            ))}
            <a
              href="#booking"
              onClick={() => setOpen(false)}
              className="mt-4 flex h-11 items-center justify-center rounded-[10px] bg-ink text-[15px] font-medium text-white"
            >
              Записаться
            </a>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
