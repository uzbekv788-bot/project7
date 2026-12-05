"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2, X } from "lucide-react";

export const EASE = [0.22, 1, 0.36, 1] as const;

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (res.status === 401) {
    window.location.href = "/admin/login";
    throw new Error("Требуется вход");
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Ошибка ${res.status}`);
  return data;
}

/** Loads a JSON resource and exposes reload */
export function useResource<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api<T>(url));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, [url]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, setData, error, loading, reload };
}

/* ---------- toast ---------- */

type Toast = { id: number; text: string; tone: "ok" | "error" };
const ToastCtx = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setItems((t) => [...t, { id, text, tone }]);
    setTimeout(() => setItems((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-[70] flex -translate-x-1/2 flex-col items-center gap-2">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div
              key={t.id}
              role="status"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.2, ease: EASE }}
              className={`rounded-[10px] px-4 py-2.5 text-[14px] shadow-float ${
                t.tone === "ok" ? "bg-g-ink text-white" : "bg-negative text-white"
              }`}
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- controls ---------- */

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
  size?: "sm" | "md";
};

export function Button({
  variant = "secondary",
  loading,
  size = "md",
  className = "",
  children,
  ...rest
}: BtnProps) {
  const tone = {
    primary: "bg-g-ink text-white hover:bg-[#2c2c31]",
    secondary: "border border-line-strong bg-g-1 text-g-ink hover:bg-g-2",
    ghost: "text-g-ink-2 hover:bg-g-2 hover:text-g-ink",
    danger: "text-negative hover:bg-negative/8",
  }[variant];
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-[8px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${
        size === "sm" ? "h-8 px-2.5 text-[13px]" : "h-9 px-3.5 text-[14px]"
      } ${tone} ${className}`}
    >
      {loading && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  );
}

export const inputCls =
  "h-9 w-full rounded-[8px] border border-line-strong bg-g-1 px-3 text-[14px] text-g-ink placeholder:text-g-ink-3 transition-[border-color,box-shadow] duration-150 focus:border-g-ink focus:outline-none focus:ring-2 focus:ring-g-ink/10";

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[13px] text-g-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-g-ink-3">{hint}</span>}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-150 ${
        checked ? "bg-accent" : "bg-[#d4d4d8]"
      }`}
    >
      <motion.span
        layout
        transition={{ duration: 0.18, ease: EASE }}
        className={`absolute top-0.5 size-4 rounded-full bg-white shadow-sm ${checked ? "right-0.5" : "left-0.5"}`}
      />
    </button>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[24px] font-medium leading-[1.2] text-g-ink">{title}</h1>
        {description && <p className="mt-1 text-[14px] text-g-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`rounded-[14px] border border-line bg-g-1 ${className}`}>{children}</div>;
}

export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="text-[15px] font-medium text-g-ink">{title}</p>
      {text && <p className="mt-1 text-[14px] text-g-ink-3">{text}</p>}
    </div>
  );
}

export function Loading() {
  return (
    <div className="flex items-center gap-2 px-6 py-10 text-[14px] text-g-ink-3">
      <Loader2 size={16} className="animate-spin" />
      Загрузка
    </div>
  );
}

export function ErrorNote({ text }: { text: string }) {
  return (
    <div
      role="alert"
      className="mb-4 rounded-[10px] bg-negative/8 px-4 py-3 text-[14px] text-negative"
    >
      {text}
    </div>
  );
}

/** Side drawer for create / edit forms */
export function Drawer({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60]">
          <motion.div
            className="absolute inset-0 bg-g-ink/30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.aside
            role="dialog"
            aria-label={title}
            initial={{ x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 24, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="absolute inset-y-0 right-0 flex w-full max-w-[520px] flex-col bg-g-1 shadow-float"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-5">
              <h2 className="text-[16px] font-medium text-g-ink">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть"
                className="grid size-8 place-items-center rounded-[8px] text-g-ink-3 hover:bg-g-2 hover:text-g-ink"
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{children}</div>
            {footer && (
              <div className="flex shrink-0 justify-end gap-2 border-t border-line px-5 py-3">
                {footer}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Two-step delete: first click arms, second confirms */
export function DeleteButton({
  onConfirm,
  label = "Удалить",
}: {
  onConfirm: () => void | Promise<void>;
  label?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 2500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button
      size="sm"
      variant="danger"
      aria-label={armed ? "Подтвердить удаление" : label}
      onClick={() => (armed ? void onConfirm() : setArmed(true))}
    >
      {armed ? "Точно удалить?" : label}
    </Button>
  );
}

export function SourceTag({ source }: { source: "admin" | "ai" }) {
  return (
    <span
      className={`inline-flex h-6 items-center rounded-[6px] px-2 text-[12px] ${
        source === "admin" ? "bg-g-2 text-g-ink-2" : "bg-accent-soft text-accent-ink"
      }`}
    >
      {source === "admin" ? "Админ" : "ИИ"}
    </span>
  );
}
