"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, Pencil, Sparkles } from "lucide-react";
import {
  api,
  Button,
  Card,
  DeleteButton,
  EASE,
  Empty,
  ErrorNote,
  inputCls,
  Loading,
  PageHeader,
  useResource,
  useToast,
} from "@/components/admin/ui";
import { formatDateTime } from "@/lib/format";
import type { AdminMessage, ChatSessionRow } from "@/lib/admin-types";

export default function ChatsPage() {
  const sessions = useResource<{ items: ChatSessionRow[] }>("/api/admin/chats");
  const [selected, setSelected] = useState<string | null>(null);
  const toast = useToast();

  useEffect(() => {
    if (!selected && sessions.data?.items.length) setSelected(sessions.data.items[0].id);
  }, [sessions.data, selected]);

  async function removeSession(id: string) {
    try {
      await api(`/api/admin/chats/${id}`, { method: "DELETE" });
      sessions.setData((d) => d && { items: d.items.filter((x) => x.id !== id) });
      setSelected(null);
      toast("Диалог удалён");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    }
  }

  return (
    <>
      <PageHeader
        title="Диалоги"
        description="Переписка клиентов с ассистентом на сайте и в Telegram. Любое сообщение можно исправить или удалить"
      />
      {sessions.error && <ErrorNote text={sessions.error} />}
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="max-h-[70svh] overflow-y-auto">
          {sessions.loading && !sessions.data ? (
            <Loading />
          ) : !sessions.data?.items.length ? (
            <Empty title="Диалогов пока нет" />
          ) : (
            <ul className="divide-y divide-line" data-testid="chat-sessions">
              {sessions.data.items.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(s.id)}
                    className={`block w-full px-4 py-3 text-left transition-colors duration-150 ${
                      selected === s.id ? "bg-g-2" : "hover:bg-g-2/50"
                    }`}
                  >
                    <p className="line-clamp-1 text-[14px] text-g-ink">
                      {s.preview ?? "Без сообщений"}
                    </p>
                    <p className="tabular mt-0.5 flex justify-between text-[12px] text-g-ink-3">
                      <span>
                        {s.channel === "telegram" ? "Telegram" : "Сайт"}, {s.messageCount} сообщ.
                      </span>
                      <span>{formatDateTime(s.lastMessageAt)}</span>
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {selected ? (
          <Conversation
            key={selected}
            id={selected}
            onRemoveSession={() => removeSession(selected)}
          />
        ) : (
          <Card>
            <Empty title="Выберите диалог" />
          </Card>
        )}
      </div>
    </>
  );
}

function Conversation({ id, onRemoveSession }: { id: string; onRemoveSession: () => void }) {
  const { data, setData, error, loading } = useResource<{ messages: AdminMessage[] }>(
    `/api/admin/chats/${id}`,
  );
  const [editing, setEditing] = useState<number | null>(null);
  const [value, setValue] = useState("");
  const toast = useToast();

  async function save(m: AdminMessage) {
    try {
      const res = await api<{ item: AdminMessage }>(`/api/admin/messages/${m.id}`, {
        method: "PUT",
        body: JSON.stringify({ content: value }),
      });
      setData((d) => d && { messages: d.messages.map((x) => (x.id === m.id ? res.item : x)) });
      setEditing(null);
      toast("Сообщение изменено");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    }
  }

  async function remove(m: AdminMessage) {
    try {
      await api(`/api/admin/messages/${m.id}`, { method: "DELETE" });
      setData((d) => d && { messages: d.messages.filter((x) => x.id !== m.id) });
      toast("Сообщение удалено");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Ошибка", "error");
    }
  }

  return (
    <Card className="flex max-h-[70svh] flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-line px-5">
        <p className="font-mono text-[12px] text-g-ink-3">{id.slice(0, 8)}</p>
        <DeleteButton onConfirm={onRemoveSession} label="Удалить диалог" />
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4" data-testid="admin-conversation">
        {error && <ErrorNote text={error} />}
        {loading && !data && <Loading />}
        <AnimatePresence initial={false}>
          {data?.messages.map((m) => (
            <motion.div
              key={m.id}
              layout
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE }}
              className={`group mb-4 flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
            >
              {editing === m.id ? (
                <div className="flex w-full max-w-[80%] flex-col items-end gap-2">
                  <textarea
                    autoFocus
                    aria-label="Текст сообщения"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    className={`${inputCls} h-28 resize-none py-2`}
                  />
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                      Отмена
                    </Button>
                    <Button size="sm" variant="primary" onClick={() => void save(m)}>
                      Сохранить
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  className={`max-w-[80%] whitespace-pre-wrap rounded-[12px] px-3.5 py-2.5 text-[14px] leading-[20px] ${
                    m.role === "user" ? "bg-g-ink text-white" : "bg-g-2 text-g-ink"
                  }`}
                >
                  {m.content}
                </div>
              )}
              <div className="mt-1 flex items-center gap-2 text-[12px] text-g-ink-3">
                {m.source === "base" && (
                  <span className="inline-flex items-center gap-1">
                    <BookOpen size={12} strokeWidth={1.5} /> из базы
                  </span>
                )}
                {m.source === "ai" && (
                  <span className="inline-flex items-center gap-1">
                    <Sparkles size={12} strokeWidth={1.5} /> ИИ
                  </span>
                )}
                {m.editedAt && <span>изменено</span>}
                <span className="tabular">{formatDateTime(m.createdAt)}</span>
                {editing !== m.id && (
                  <span className="flex opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Изменить сообщение"
                      onClick={() => {
                        setEditing(m.id);
                        setValue(m.content);
                      }}
                    >
                      <Pencil size={13} strokeWidth={1.5} />
                    </Button>
                    <DeleteButton onConfirm={() => remove(m)} />
                  </span>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Card>
  );
}
