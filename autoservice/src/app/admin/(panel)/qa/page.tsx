"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus, Search } from "lucide-react";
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
  SourceTag,
  Toggle,
  useResource,
  useToast,
} from "@/components/admin/ui";
import { formatDateTime } from "@/lib/format";
import type { QaEntry } from "@/lib/admin-types";

type Draft = { id?: number; question: string; answer: string; isPublished: boolean };
const EMPTY: Draft = { question: "", answer: "", isPublished: true };

const FILTERS = [
  { key: "all", label: "Все" },
  { key: "admin", label: "От админа" },
  { key: "ai", label: "От ИИ" },
  { key: "hidden", label: "Скрытые" },
] as const;

export default function QaPage() {
  const { data, setData, error, loading } = useResource<{ items: QaEntry[] }>("/api/admin/qa");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.items ?? []).filter((e) => {
      if (filter === "admin" && e.source !== "admin") return false;
      if (filter === "ai" && e.source !== "ai") return false;
      if (filter === "hidden" && e.isPublished) return false;
      return !q || e.question.toLowerCase().includes(q) || e.answer.toLowerCase().includes(q);
    });
  }, [data, query, filter]);

  async function save(markAdmin = false) {
    if (!draft) return;
    if (draft.question.trim().length < 3 || draft.answer.trim().length < 2) {
      toast("Заполните вопрос и ответ", "error");
      return;
    }
    setSaving(true);
    try {
      const body = JSON.stringify({ ...draft, ...(markAdmin ? { source: "admin" } : {}) });
      const res = draft.id
        ? await api<{ item: QaEntry }>(`/api/admin/qa/${draft.id}`, { method: "PUT", body })
        : await api<{ item: QaEntry }>("/api/admin/qa", { method: "POST", body });
      setData((d) => {
        const list = d?.items ?? [];
        return {
          items: draft.id
            ? list.map((x) => (x.id === res.item.id ? res.item : x))
            : [res.item, ...list],
        };
      });
      toast(draft.id ? "Ответ сохранён" : "Ответ добавлен");
      setDraft(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    } finally {
      setSaving(false);
    }
  }

  async function togglePublished(e: QaEntry, isPublished: boolean) {
    setData((d) => d && { items: d.items.map((x) => (x.id === e.id ? { ...x, isPublished } : x)) });
    try {
      await api(`/api/admin/qa/${e.id}`, { method: "PUT", body: JSON.stringify({ isPublished }) });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Ошибка", "error");
    }
  }

  async function remove(id: number) {
    try {
      await api(`/api/admin/qa/${id}`, { method: "DELETE" });
      setData((d) => d && { items: d.items.filter((x) => x.id !== id) });
      setDraft(null);
      toast("Ответ удалён");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    }
  }

  const current = draft?.id ? data?.items.find((x) => x.id === draft.id) : undefined;

  return (
    <>
      <PageHeader
        title="База ответов"
        description="Ассистент сначала ищет ответ здесь. Новые ответы ИИ попадают сюда автоматически"
        actions={
          <Button variant="primary" onClick={() => setDraft({ ...EMPTY })}>
            <Plus size={16} strokeWidth={1.75} />
            Добавить ответ
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-[320px]">
          <Search
            size={16}
            strokeWidth={1.5}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-g-ink-3"
          />
          <input
            aria-label="Поиск по базе"
            placeholder="Поиск"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`${inputCls} pl-9`}
          />
        </div>
        <div className="flex gap-1" role="tablist">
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
            </button>
          ))}
        </div>
      </div>
      {error && <ErrorNote text={error} />}
      <Card>
        {loading && !data ? (
          <Loading />
        ) : items.length === 0 ? (
          <Empty title="Ничего не найдено" text="Добавьте ответ или измените фильтр" />
        ) : (
          <ul className="divide-y divide-line" data-testid="qa-list">
            <AnimatePresence initial={false}>
              {items.map((e) => (
                <motion.li
                  layout
                  key={e.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  className="grid gap-3 px-5 py-4 md:grid-cols-[1fr_auto] md:items-center"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        id: e.id,
                        question: e.question,
                        answer: e.answer,
                        isPublished: e.isPublished,
                      })
                    }
                    className="min-w-0 text-left"
                  >
                    <p
                      className={`text-[14px] font-medium ${e.isPublished ? "text-g-ink" : "text-g-ink-3"}`}
                    >
                      {e.question}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[14px] leading-[20px] text-g-ink-2">
                      {e.answer}
                    </p>
                  </button>
                  <div className="flex items-center gap-4">
                    <SourceTag source={e.source} />
                    <span className="tabular w-[72px] text-right text-[12px] text-g-ink-3">
                      {e.hits} {plural(e.hits)}
                    </span>
                    <Toggle
                      checked={e.isPublished}
                      onChange={(v) => void togglePublished(e, v)}
                      label="Показывать клиентам"
                    />
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Card>

      <Drawer
        open={!!draft}
        title={draft?.id ? "Ответ ассистента" : "Новый ответ"}
        onClose={() => setDraft(null)}
        footer={
          <>
            {draft?.id && <DeleteButton onConfirm={() => remove(draft.id!)} />}
            <div className="flex-1" />
            {current?.source === "ai" && (
              <Button onClick={() => void save(true)} loading={saving}>
                Проверено, сохранить как ответ админа
              </Button>
            )}
            <Button variant="primary" onClick={() => void save()} loading={saving}>
              Сохранить
            </Button>
          </>
        }
      >
        {draft && (
          <div className="flex flex-col gap-4">
            {current && (
              <p className="flex items-center gap-2 text-[12px] text-g-ink-3">
                <SourceTag source={current.source} />
                Создан {formatDateTime(current.createdAt)}, использован {current.hits}{" "}
                {plural(current.hits)}
              </p>
            )}
            <Field label="Вопрос клиента" hint="Пишите так, как спрашивают клиенты">
              <textarea
                className={`${inputCls} h-20 resize-none py-2`}
                value={draft.question}
                onChange={(e) => setDraft({ ...draft, question: e.target.value })}
              />
            </Field>
            <Field label="Ответ">
              <textarea
                className={`${inputCls} h-48 resize-none py-2`}
                value={draft.answer}
                onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
              />
            </Field>
            <label className="flex items-center gap-3 text-[14px] text-g-ink">
              <Toggle
                checked={draft.isPublished}
                onChange={(v) => setDraft({ ...draft, isPublished: v })}
                label="Показывать клиентам"
              />
              Ассистент использует этот ответ
            </label>
          </div>
        )}
      </Drawer>
    </>
  );
}

function plural(n: number) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "раз";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "раза";
  return "раз";
}
