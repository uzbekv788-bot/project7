"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Send } from "lucide-react";
import {
  api,
  Card,
  DeleteButton,
  EASE,
  Empty,
  ErrorNote,
  Loading,
  PageHeader,
  useResource,
  useToast,
} from "@/components/admin/ui";
import { Plate } from "@/components/site/Plate";
import { formatDateTime, phoneHref } from "@/lib/format";
import type { Feedback, FeedbackStatus } from "@/lib/admin-types";

const STATUS: Record<FeedbackStatus, string> = {
  new: "Новая",
  in_progress: "В работе",
  done: "Закрыта",
};
const FILTERS: { key: "all" | FeedbackStatus; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "new", label: "Новые" },
  { key: "in_progress", label: "В работе" },
  { key: "done", label: "Закрытые" },
];

export default function FeedbackPage() {
  const { data, setData, error, loading } = useResource<{ items: Feedback[] }>(
    "/api/admin/feedback",
  );
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const toast = useToast();
  const items = (data?.items ?? []).filter((f) => filter === "all" || f.status === filter);

  async function setStatus(f: Feedback, status: FeedbackStatus) {
    setData((d) => d && { items: d.items.map((x) => (x.id === f.id ? { ...x, status } : x)) });
    try {
      await api(`/api/admin/feedback/${f.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast(`Статус: ${STATUS[status].toLowerCase()}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    }
  }

  async function remove(f: Feedback) {
    try {
      await api(`/api/admin/feedback/${f.id}`, { method: "DELETE" });
      setData((d) => d && { items: d.items.filter((x) => x.id !== f.id) });
      toast("Заявка удалена");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    }
  }

  return (
    <>
      <PageHeader
        title="Заявки"
        description="С сайта и из Telegram Mini App. Каждая новая заявка уходит в бота"
      />
      <div className="mb-4 flex gap-1" role="tablist">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`h-8 rounded-[8px] px-3 text-[13px] transition-colors duration-150 ${
              filter === f.key ? "bg-g-ink text-white" : "text-g-ink-2 hover:bg-g-2"
            }`}
          >
            {f.label}
            {data && f.key !== "all" && (
              <span className="tabular ml-1.5 opacity-60">
                {data.items.filter((x) => x.status === f.key).length}
              </span>
            )}
          </button>
        ))}
      </div>
      {error && <ErrorNote text={error} />}
      <Card>
        {loading && !data ? (
          <Loading />
        ) : items.length === 0 ? (
          <Empty title="Заявок нет" text="Новые заявки с сайта появятся здесь" />
        ) : (
          <ul className="divide-y divide-line" data-testid="feedback-list">
            <AnimatePresence initial={false}>
              {items.map((f) => (
                <motion.li
                  key={f.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25, ease: EASE }}
                  className="grid gap-3 px-5 py-4 md:grid-cols-[1fr_auto] md:items-start"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <p className="text-[15px] font-medium text-g-ink">{f.name}</p>
                      <a
                        href={phoneHref(f.phone)}
                        className="tabular text-[14px] text-g-ink-2 hover:underline"
                      >
                        {f.phone}
                      </a>
                      {f.plate && <Plate value={f.plate} size="sm" />}
                      {f.discount ? (
                        <span
                          title={`Промокод ${f.promoCode}`}
                          className="tabular rounded-[2px] bg-accent/10 px-1.5 py-0.5 text-[12px] font-medium text-accent"
                        >
                          −{f.discount}% · {f.promoCode}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-[14px] text-g-ink-2">
                      {[f.car, f.service ?? "Диагностика"].filter(Boolean).join(", ")}
                    </p>
                    {f.message && (
                      <p className="mt-2 max-w-[70ch] text-[14px] leading-[20px] text-g-ink">
                        {f.message}
                      </p>
                    )}
                    <p className="tabular mt-2 flex items-center gap-2 text-[12px] text-g-ink-3">
                      {formatDateTime(f.createdAt)}
                      <span>{f.channel === "telegram" ? "Mini App" : "Сайт"}</span>
                      {f.telegramSent && (
                        <span className="inline-flex items-center gap-1">
                          <Send size={12} strokeWidth={1.5} /> в боте
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Статус заявки"
                      value={f.status}
                      onChange={(e) => void setStatus(f, e.target.value as FeedbackStatus)}
                      className={`h-8 rounded-[8px] border border-line-strong px-2 text-[13px] ${
                        f.status === "new" ? "bg-accent-soft text-accent-ink" : "bg-g-1 text-g-ink"
                      }`}
                    >
                      {Object.entries(STATUS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <DeleteButton onConfirm={() => remove(f)} />
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Card>
    </>
  );
}
