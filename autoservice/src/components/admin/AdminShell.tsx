"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BookOpenText,
  ExternalLink,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessagesSquare,
  PanelsTopLeft,
  Star,
  Wrench,
} from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { EASE, ToastProvider } from "./ui";

const nav = [
  { href: "/admin", label: "Обзор", icon: LayoutDashboard },
  { href: "/admin/feedback", label: "Заявки", icon: Inbox },
  { href: "/admin/chats", label: "Диалоги", icon: MessagesSquare },
  { href: "/admin/qa", label: "База ответов", icon: BookOpenText },
  { href: "/admin/content", label: "Контент сайта", icon: PanelsTopLeft },
  { href: "/admin/services", label: "Услуги и цены", icon: Wrench },
  { href: "/admin/reviews", label: "Отзывы", icon: Star },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Разделы админки" className="flex flex-col gap-0.5">
      {nav.map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`relative flex h-9 items-center gap-2.5 rounded-[8px] px-2.5 text-[14px] transition-colors duration-150 ${
              active ? "text-g-ink" : "text-g-ink-2 hover:bg-g-2/70 hover:text-g-ink"
            }`}
          >
            {active && (
              <motion.span
                layoutId="admin-nav"
                transition={{ duration: 0.25, ease: EASE }}
                className="absolute inset-0 rounded-[8px] border border-line bg-g-1 shadow-[0_1px_2px_rgb(0_0_0/0.05)]"
              />
            )}
            <Icon size={16} strokeWidth={1.5} className="relative text-g-ink-3" />
            <span className="relative">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/admin/login";
  }

  const footer = (
    <div className="flex flex-col gap-0.5 border-t border-line pt-3">
      <a
        href="/"
        target="_blank"
        className="flex h-9 items-center gap-2.5 rounded-[8px] px-2.5 text-[14px] text-g-ink-2 hover:bg-g-2/70 hover:text-g-ink"
      >
        <ExternalLink size={16} strokeWidth={1.5} className="text-g-ink-3" />
        Открыть сайт
      </a>
      <button
        type="button"
        onClick={logout}
        className="flex h-9 items-center gap-2.5 rounded-[8px] px-2.5 text-left text-[14px] text-g-ink-2 hover:bg-g-2/70 hover:text-g-ink"
      >
        <LogOut size={16} strokeWidth={1.5} className="text-g-ink-3" />
        Выйти
      </button>
    </div>
  );

  return (
    <div className="admin-theme">
      <ToastProvider>
        <div className="min-h-svh bg-g-0 text-g-ink">
          <aside className="fixed inset-y-0 left-0 hidden w-[248px] flex-col border-r border-line bg-g-2/60 px-3 py-4 lg:flex">
            <div className="px-2.5 pb-6">
              <Logo brand="Usta Servis" />
              <p className="mt-1 pl-[32px] text-[12px] text-g-ink-3">Админ-панель</p>
            </div>
            <div className="flex-1">
              <NavList />
            </div>
            {footer}
          </aside>

          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-g-0/90 px-4 backdrop-blur lg:hidden">
            <Logo brand="Usta Servis" />
            <button
              type="button"
              aria-label="Меню"
              onClick={() => setOpen((v) => !v)}
              className="grid size-9 place-items-center rounded-[8px] text-g-ink"
            >
              <Menu size={20} strokeWidth={1.5} />
            </button>
          </header>
          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="sticky top-14 z-30 border-b border-line bg-g-0 p-3 lg:hidden"
              >
                <NavList onNavigate={() => setOpen(false)} />
                <div className="mt-3">{footer}</div>
              </motion.div>
            )}
          </AnimatePresence>

          <main className="px-4 py-6 md:px-8 md:py-8 lg:ml-[248px]">
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="mx-auto max-w-[1280px]"
            >
              {children}
            </motion.div>
          </main>
        </div>
      </ToastProvider>
    </div>
  );
}
