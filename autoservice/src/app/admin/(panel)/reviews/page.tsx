"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus, Star } from "lucide-react";
import {
  api,
  Button,
  Card,
  DeleteButton,
  Drawer,
  EASE,
  Empty,
  ErrorNote,
  Field,
  inputCls,
  Loading,
  PageHeader,
  Toggle,
  useResource,
  useToast,
} from "@/components/admin/ui";
import type { Review } from "@/lib/content/types";

type Draft = Omit<Review, "id" | "createdAt"> & { id?: number };
const EMPTY: Draft = { author: "", car: "", text: "", rating: 5, isPublished: true };

export default function ReviewsPage() {
  const { data, setData, error, loading } = useResource<{ items: Review[] }>("/api/admin/reviews");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  async function save() {
    if (!draft) return;
    if (draft.author.trim().length < 2 || draft.text.trim().length < 5)
      return toast("Заполните имя и текст", "error");
    setSaving(true);
    try {
      const body = JSON.stringify(draft);
      const res = draft.id
        ? await api<{ item: Review }>(`/api/admin/reviews/${draft.id}`, { method: "PUT", body })
        : await api<{ item: Review }>("/api/admin/reviews", { method: "POST", body });
      setData((d) => {
        const list = d?.items ?? [];
        return {
          items: draft.id
            ? list.map((x) => (x.id === res.item.id ? res.item : x))
            : [res.item, ...list],
        };
      });
      toast(draft.id ? "Отзыв сохранён" : "Отзыв добавлен");
      setDraft(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(r: Review, isPublished: boolean) {
    setData((d) => d && { items: d.items.map((x) => (x.id === r.id ? { ...x, isPublished } : x)) });
    try {
      await api(`/api/admin/reviews/${r.id}`, {
        method: "PUT",
        body: JSON.stringify({ ...r, isPublished }),
      });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    }
  }

  async function remove(id: number) {
    try {
      await api(`/api/admin/reviews/${id}`, { method: "DELETE" });
      setData((d) => d && { items: d.items.filter((x) => x.id !== id) });
      setDraft(null);
      toast("Отзыв удалён");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    }
  }

  return (
    <>
      <PageHeader
        title="Отзывы"
        description="Первый опубликованный отзыв показывается на сайте крупно"
        actions={
          <Button variant="primary" onClick={() => setDraft({ ...EMPTY })}>
            <Plus size={16} strokeWidth={1.75} />
            Добавить отзыв
          </Button>
        }
      />
      {error && <ErrorNote text={error} />}
      <Card>
        {loading && !data ? (
          <Loading />
        ) : !data?.items.length ? (
          <Empty title="Отзывов нет" />
        ) : (
          <ul className="divide-y divide-line">
            <AnimatePresence initial={false}>
              {data.items.map((r) => (
                <motion.li
                  key={r.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  className="flex items-start gap-4 px-5 py-4"
                >
                  <button
                    type="button"
                    onClick={() => setDraft({ ...r })}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-[14px] font-medium text-g-ink">
                      {r.author}
                      <span className="font-normal text-g-ink-3">, {r.car}</span>
                    </p>
                    <p className="mt-1 line-clamp-2 text-[14px] text-g-ink-2">{r.text}</p>
                  </button>
                  <span className="tabular flex items-center gap-1 text-[13px] text-g-ink-2">
                    <Star size={13} strokeWidth={1.5} className="fill-g-ink-2" />
                    {r.rating}
                  </span>
                  <Toggle
                    checked={r.isPublished}
                    onChange={(v) => void toggle(r, v)}
                    label="Опубликован"
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Card>
      <Drawer
        open={!!draft}
        title={draft?.id ? "Отзыв" : "Новый отзыв"}
        onClose={() => setDraft(null)}
        footer={
          <>
            {draft?.id && <DeleteButton onConfirm={() => remove(draft.id!)} />}
            <div className="flex-1" />
            <Button variant="primary" onClick={() => void save()} loading={saving}>
              Сохранить
            </Button>
          </>
        }
      >
        {draft && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Имя">
              <input
                className={inputCls}
                value={draft.author}
                onChange={(e) => setDraft({ ...draft, author: e.target.value })}
              />
            </Field>
            <Field label="Автомобиль">
              <input
                className={inputCls}
                value={draft.car}
                onChange={(e) => setDraft({ ...draft, car: e.target.value })}
              />
            </Field>
            <Field label="Текст" className="sm:col-span-2">
              <textarea
                className={`${inputCls} h-32 resize-none py-2`}
                value={draft.text}
                onChange={(e) => setDraft({ ...draft, text: e.target.value })}
              />
            </Field>
            <Field label="Оценка">
              <select
                className={inputCls}
                value={draft.rating}
                onChange={(e) => setDraft({ ...draft, rating: Number(e.target.value) })}
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex items-end gap-3 pb-2 text-[14px]">
              <Toggle
                checked={draft.isPublished}
                onChange={(v) => setDraft({ ...draft, isPublished: v })}
                label="Опубликован"
              />
              На сайте
            </label>
          </div>
        )}
      </Drawer>
    </>
  );
}
