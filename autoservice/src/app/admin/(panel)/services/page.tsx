"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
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
import { formatNumber, formatPriceFrom } from "@/lib/format";
import { SERVICE_CATEGORIES, type Service } from "@/lib/content/types";

type Draft = Omit<Service, "id"> & { id?: number };

const EMPTY: Draft = {
  category: "Обслуживание",
  title: "",
  description: "",
  priceFrom: 100000,
  priceTo: null,
  isFrom: true,
  duration: "1 ч",
  sort: 100,
  isActive: true,
};

export default function ServicesPage() {
  const { data, setData, error, loading } = useResource<{ items: Service[] }>(
    "/api/admin/services",
  );
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const grouped = SERVICE_CATEGORIES.map((c) => ({
    category: c,
    items: (data?.items ?? []).filter((s) => s.category === c),
  }))
    .concat([
      {
        category: "Другое" as (typeof SERVICE_CATEGORIES)[number],
        items: (data?.items ?? []).filter(
          (s) => !(SERVICE_CATEGORIES as readonly string[]).includes(s.category),
        ),
      },
    ])
    .filter((g) => g.items.length);

  async function save() {
    if (!draft) return;
    if (draft.title.trim().length < 2) return toast("Укажите название услуги", "error");
    setSaving(true);
    try {
      const body = JSON.stringify(draft);
      const res = draft.id
        ? await api<{ item: Service }>(`/api/admin/services/${draft.id}`, { method: "PUT", body })
        : await api<{ item: Service }>("/api/admin/services", { method: "POST", body });
      setData((d) => {
        const list = d?.items ?? [];
        const next = draft.id
          ? list.map((x) => (x.id === res.item.id ? res.item : x))
          : [...list, res.item];
        return { items: next.sort((a, b) => a.sort - b.sort) };
      });
      toast(draft.id ? "Услуга сохранена" : "Услуга добавлена");
      setDraft(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(s: Service, isActive: boolean) {
    setData((d) => d && { items: d.items.map((x) => (x.id === s.id ? { ...x, isActive } : x)) });
    try {
      await api(`/api/admin/services/${s.id}`, {
        method: "PUT",
        body: JSON.stringify({ ...s, isActive }),
      });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    }
  }

  async function remove(id: number) {
    try {
      await api(`/api/admin/services/${id}`, { method: "DELETE" });
      setData((d) => d && { items: d.items.filter((x) => x.id !== id) });
      setDraft(null);
      toast("Услуга удалена");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    }
  }

  return (
    <>
      <PageHeader
        title="Услуги и цены"
        description="Цены в сумах, без запчастей. Скрытые услуги не видны на сайте"
        actions={
          <Button variant="primary" onClick={() => setDraft({ ...EMPTY })}>
            <Plus size={16} strokeWidth={1.75} />
            Добавить услугу
          </Button>
        }
      />
      {error && <ErrorNote text={error} />}
      {loading && !data ? (
        <Card>
          <Loading />
        </Card>
      ) : grouped.length === 0 ? (
        <Card>
          <Empty title="Услуг нет" text="Добавьте первую услугу" />
        </Card>
      ) : (
        <div className="flex flex-col gap-6" data-testid="services-admin">
          {grouped.map((g) => (
            <section key={g.category}>
              <h2 className="mb-2 px-1 text-[13px] text-g-ink-3">{g.category}</h2>
              <Card>
                <ul className="divide-y divide-line">
                  <AnimatePresence initial={false}>
                    {g.items.map((s) => (
                      <motion.li
                        key={s.id}
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2, ease: EASE }}
                        className="flex items-center gap-4 px-5 py-3"
                      >
                        <button
                          type="button"
                          onClick={() => setDraft({ ...s })}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p
                            className={`text-[14px] font-medium ${s.isActive ? "text-g-ink" : "text-g-ink-3"}`}
                          >
                            {s.title}
                          </p>
                          <p className="truncate text-[13px] text-g-ink-3">{s.description}</p>
                        </button>
                        <span className="tabular hidden w-[160px] text-right text-[14px] text-g-ink sm:block">
                          {formatPriceFrom(s.priceFrom, s.priceTo, s.isFrom)}
                        </span>
                        <span className="hidden w-[72px] text-right text-[13px] text-g-ink-3 md:block">
                          {s.duration}
                        </span>
                        <Toggle
                          checked={s.isActive}
                          onChange={(v) => void toggle(s, v)}
                          label="Показывать на сайте"
                        />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}

      <Drawer
        open={!!draft}
        title={draft?.id ? "Услуга" : "Новая услуга"}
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
            <Field label="Название" className="sm:col-span-2">
              <input
                className={inputCls}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </Field>
            <Field label="Что входит" className="sm:col-span-2">
              <textarea
                className={`${inputCls} h-20 resize-none py-2`}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </Field>
            <Field label="Категория">
              <select
                className={inputCls}
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Длительность">
              <input
                className={inputCls}
                value={draft.duration}
                onChange={(e) => setDraft({ ...draft, duration: e.target.value })}
              />
            </Field>
            <Field label="Цена, сум" hint={formatNumber(draft.priceFrom || 0) + " сум"}>
              <input
                className={`${inputCls} tabular`}
                inputMode="numeric"
                value={draft.priceFrom || ""}
                onChange={(e) =>
                  setDraft({ ...draft, priceFrom: Number(e.target.value.replace(/\D/g, "")) })
                }
              />
            </Field>
            <Field label="Цена до, сум" hint="Пусто — одна цена">
              <input
                className={`${inputCls} tabular`}
                inputMode="numeric"
                value={draft.priceTo ?? ""}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "");
                  setDraft({ ...draft, priceTo: v ? Number(v) : null });
                }}
              />
            </Field>
            <Field label="Порядок" hint="Меньше — выше в списке">
              <input
                className={`${inputCls} tabular`}
                inputMode="numeric"
                value={draft.sort}
                onChange={(e) =>
                  setDraft({ ...draft, sort: Number(e.target.value.replace(/\D/g, "")) || 0 })
                }
              />
            </Field>
            <div className="flex flex-col justify-end gap-3 pb-1">
              <label className="flex items-center gap-3 text-[14px]">
                <Toggle
                  checked={draft.isFrom}
                  onChange={(v) => setDraft({ ...draft, isFrom: v })}
                  label="Цена от"
                />
                Писать «от»
              </label>
              <label className="flex items-center gap-3 text-[14px]">
                <Toggle
                  checked={draft.isActive}
                  onChange={(v) => setDraft({ ...draft, isActive: v })}
                  label="Показывать на сайте"
                />
                На сайте
              </label>
            </div>
            <p className="tabular text-[14px] text-g-ink-2 sm:col-span-2">
              На сайте: {formatPriceFrom(draft.priceFrom || 0, draft.priceTo, draft.isFrom)}
            </p>
          </div>
        )}
      </Drawer>
    </>
  );
}
