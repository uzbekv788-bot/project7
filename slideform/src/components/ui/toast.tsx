"use client";

import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, AlertTriangle, Info, X, XCircle } from "lucide-react";
import { create } from "zustand";
import { cn } from "@/lib/cn";

export type ToastTone = "neutral" | "ok" | "warn" | "danger";

export type ToastInput = {
  title: string;
  description?: string;
  tone?: ToastTone;
  action?: { label: string; onClick: () => void };
  duration?: number;
};

type ToastItem = ToastInput & { id: number };

type ToastStore = {
  items: ToastItem[];
  push: (t: ToastInput) => number;
  dismiss: (id: number) => void;
};

let seq = 0;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

export const useToasts = create<ToastStore>((set, get) => ({
  items: [],
  push: (t) => {
    const id = ++seq;
    set({ items: [...get().items.slice(-3), { ...t, id }] });
    const duration = t.duration ?? (t.action ? 6000 : 3500);
    timers.set(
      id,
      setTimeout(() => get().dismiss(id), duration),
    );
    return id;
  },
  dismiss: (id) => {
    clearTimeout(timers.get(id));
    timers.delete(id);
    set({ items: get().items.filter((i) => i.id !== id) });
  },
}));

/** Show a toast from anywhere (also outside React). */
export const toast = (t: ToastInput) => useToasts.getState().push(t);

const icons: Record<ToastTone, React.ReactNode> = {
  neutral: <Info className="size-4 text-muted" />,
  ok: <CheckCircle2 className="size-4 text-ok" />,
  warn: <AlertTriangle className="size-4 text-warn" />,
  danger: <XCircle className="size-4 text-danger" />,
};

export function Toaster() {
  const { items, dismiss } = useToasts();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6"
    >
      <AnimatePresence initial={false}>
        {items.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.16 } }}
            transition={{ type: "spring", stiffness: 480, damping: 36 }}
            role="status"
            className={cn(
              "pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-md border border-line bg-surface py-2.5 pl-3.5 pr-2 shadow-pop",
            )}
          >
            <span className="mt-0.5">{icons[t.tone ?? "neutral"]}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-fg">{t.title}</p>
              {t.description ? <p className="text-xs text-muted">{t.description}</p> : null}
            </div>
            {t.action ? (
              <button
                type="button"
                onClick={() => {
                  t.action!.onClick();
                  dismiss(t.id);
                }}
                className="h-7 rounded-sm px-2 text-sm font-medium text-accent transition-colors hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
              >
                {t.action.label}
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Закрыть уведомление"
              onClick={() => dismiss(t.id)}
              className="inline-flex size-7 items-center justify-center rounded-sm text-subtle transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <X className="size-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
