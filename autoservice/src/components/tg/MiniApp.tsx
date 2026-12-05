"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ClipboardList, MessageCircle, Phone, Receipt } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { BookingForm } from "@/components/site/BookingForm";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { formatPriceFrom, phoneHref } from "@/lib/format";
import type { Service, SiteSettings } from "@/lib/content/types";

const EASE = [0.22, 1, 0.36, 1] as const;

const tabs = [
  { key: "prices", label: "Цены", icon: Receipt },
  { key: "booking", label: "Запись", icon: ClipboardList },
  { key: "chat", label: "Вопрос", icon: MessageCircle },
] as const;
type Tab = (typeof tabs)[number]["key"];

/** Maps Telegram theme colours onto the site tokens so the app looks native in light and dark */
function applyTelegramTheme() {
  const tg = window.Telegram?.WebApp;
  if (!tg) return;
  const p = tg.themeParams;
  const root = document.documentElement.style;
  const set = (name: string, value?: string) => value && root.setProperty(name, value);
  set("--color-bg", p.secondary_bg_color ?? p.bg_color);
  set("--color-card", p.section_bg_color ?? p.bg_color);
  set("--color-raised", p.secondary_bg_color);
  set("--color-ink", p.text_color);
  set("--color-ink-2", p.hint_color);
  set("--color-ink-3", p.hint_color);
  set("--color-accent", p.button_color);
  set("--color-accent-ink", p.link_color ?? p.button_color);
  if (tg.colorScheme === "dark") {
    root.setProperty("--color-line", "rgb(255 255 255 / 0.08)");
    root.setProperty("--color-line-strong", "rgb(255 255 255 / 0.14)");
    root.setProperty("--color-accent-soft", "rgb(255 255 255 / 0.08)");
  }
  if (p.secondary_bg_color) tg.setHeaderColor?.(p.secondary_bg_color);
  if (p.secondary_bg_color) tg.setBackgroundColor?.(p.secondary_bg_color);
}

export function MiniApp({ settings, services }: { settings: SiteSettings; services: Service[] }) {
  const [tab, setTab] = useState<Tab>("prices");
  const [initData, setInitData] = useState<string | undefined>(undefined);
  const [name, setName] = useState<string | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (!tg) return;
    tg.ready();
    tg.expand();
    setInitData(tg.initData || undefined);
    setName(tg.initDataUnsafe.user?.first_name ?? null);
    applyTelegramTheme();
    tg.onEvent("themeChanged", applyTelegramTheme);
    return () => tg.offEvent("themeChanged", applyTelegramTheme);
  }, []);

  const groups = useMemo(() => {
    const map = new Map<string, Service[]>();
    services.forEach((s) => map.set(s.category, [...(map.get(s.category) ?? []), s]));
    return [...map.entries()];
  }, [services]);

  function go(next: Tab) {
    window.Telegram?.WebApp.HapticFeedback?.selectionChanged();
    setTab(next);
  }

  return (
    <div className="flex h-svh flex-col bg-bg text-ink" data-testid="mini-app">
      <header className="flex h-14 shrink-0 items-center justify-between px-4">
        <Logo brand={settings.brand} />
        <a
          href={phoneHref(settings.contacts.phone)}
          aria-label={`Позвонить ${settings.contacts.phone}`}
          className="grid size-10 place-items-center rounded-[10px] text-ink-2"
        >
          <Phone size={18} strokeWidth={1.5} />
        </a>
      </header>

      <main className="relative min-h-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="absolute inset-0 overflow-y-auto"
          >
            {tab === "prices" && (
              <div className="px-4 pb-6">
                <p className="text-[22px] font-medium leading-[1.2]">
                  {name ? `${name}, цены на работы` : "Цены на работы"}
                </p>
                <p className="mt-1 text-[14px] text-ink-2">
                  В сумах, без запчастей. {settings.contacts.hours}
                </p>
                {groups.map(([category, items]) => (
                  <section key={category} className="mt-5">
                    <h2 className="mb-1.5 px-1 text-[13px] text-ink-3">{category}</h2>
                    <ul className="divide-y divide-line overflow-hidden rounded-[12px] bg-card">
                      {items.map((s) => (
                        <li
                          key={s.id}
                          className="flex items-baseline justify-between gap-3 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="text-[15px]">{s.title}</p>
                            <p className="text-[13px] text-ink-3">{s.duration}</p>
                          </div>
                          <p className="tabular shrink-0 text-[15px] font-medium">
                            {formatPriceFrom(s.priceFrom, s.priceTo, s.isFrom)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
                <button
                  type="button"
                  onClick={() => go("booking")}
                  className="mt-6 h-12 w-full rounded-[12px] bg-accent text-[15px] font-medium text-white"
                >
                  Записаться
                </button>
              </div>
            )}
            {tab === "booking" && (
              <div className="px-4 pb-6">
                <p className="text-[22px] font-medium leading-[1.2]">Запись на сервис</p>
                <p className="mb-5 mt-1 text-[14px] text-ink-2">
                  Мастер перезвонит в течение 15 минут в рабочее время
                </p>
                <div className="rounded-[12px] bg-card p-4">
                  <BookingForm
                    compact
                    channel="telegram"
                    initData={initData}
                    services={services.map((s) => ({ id: s.id, title: s.title }))}
                  />
                </div>
              </div>
            )}
            {tab === "chat" && (
              <div className="h-full px-4 pb-4">
                <div className="h-full overflow-hidden rounded-[12px] bg-card">
                  <ChatPanel
                    greeting={settings.assistant.greeting}
                    suggestions={settings.assistant.suggestions}
                    initData={initData}
                  />
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <nav
        aria-label="Разделы"
        className="grid shrink-0 grid-cols-3 border-t border-line bg-card px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-1.5"
      >
        {tabs.map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => go(key)}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-12 flex-col items-center justify-center gap-0.5 rounded-[10px] text-[12px] transition-colors duration-150 ${
                active ? "text-accent-ink" : "text-ink-3"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="tg-tab"
                  transition={{ duration: reduce ? 0 : 0.25, ease: EASE }}
                  className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-accent"
                />
              )}
              <Icon size={20} strokeWidth={1.5} />
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
