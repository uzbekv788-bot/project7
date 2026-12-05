"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUp, BookOpen, Check, Pencil, RotateCcw, Sparkles, Trash2, X } from "lucide-react";
import { useChat, type ChatMessage } from "./useChat";

const EASE = [0.22, 1, 0.36, 1] as const;

type Props = {
  greeting: string;
  suggestions: string[];
  onClose?: () => void;
  initData?: string;
  title?: string;
};

export function ChatPanel({ greeting, suggestions, onClose, initData, title }: Props) {
  const chat = useChat({ initData });
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [chat.messages.length, chat.pending, reduce]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }, [draft]);

  function submit() {
    if (!draft.trim() || chat.pending) return;
    void chat.send(draft);
    setDraft("");
  }

  return (
    <div className="flex h-full flex-col" data-testid="chat-panel">
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="relative grid size-8 shrink-0 place-items-center rounded-[2px] bg-accent text-[13px] font-medium text-white">
            U
            <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card bg-positive" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-medium text-ink">
              {title ?? "Ассистент сервиса"}
            </p>
            <p className="truncate text-[12px] text-ink-3">Отвечает сразу, мастера с 9:00</p>
          </div>
        </div>
        <div className="flex items-center">
          {chat.messages.length > 0 && (
            <button
              type="button"
              onClick={() => void chat.reset()}
              aria-label="Начать новый диалог"
              title="Новый диалог"
              className="grid size-9 place-items-center rounded-[2px] text-ink-3 transition-colors duration-150 hover:bg-raised hover:text-ink"
            >
              <RotateCcw size={16} strokeWidth={1.5} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть чат"
              className="grid size-9 place-items-center rounded-[2px] text-ink-3 transition-colors duration-150 hover:bg-raised hover:text-ink"
            >
              <X size={18} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overscroll-contain px-4 py-4"
        aria-live="polite"
        data-testid="chat-messages"
      >
        <Bubble role="assistant">{greeting}</Bubble>

        <AnimatePresence initial={false}>
          {chat.messages.map((m) => (
            <motion.div
              key={m.id}
              layout={!reduce ? "position" : false}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.25, ease: EASE }}
            >
              {m.role === "user" ? (
                <UserMessage
                  message={m}
                  editing={editing === m.id}
                  disabled={chat.pending || m.id < 0}
                  onEdit={() => setEditing(m.id)}
                  onCancel={() => setEditing(null)}
                  onSave={(text) => {
                    setEditing(null);
                    if (text.trim() && text.trim() !== m.content) void chat.edit(m.id, text);
                  }}
                  onDelete={() => void chat.remove(m.id)}
                />
              ) : (
                <AssistantMessage message={m} />
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        <AnimatePresence>
          {chat.pending && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="mt-3 inline-flex h-9 items-center gap-1 rounded-[4px] bg-raised px-3.5"
              aria-label="Ассистент печатает"
              data-testid="chat-typing"
            >
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="size-1.5 rounded-full bg-ink-3"
                  animate={reduce ? undefined : { opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {chat.error && (
          <div
            role="alert"
            className="mt-3 rounded-[2px] border border-negative/25 bg-negative/5 px-3 py-2 text-[13px] text-negative"
          >
            {chat.error}{" "}
            <button type="button" onClick={chat.retry} className="underline underline-offset-2">
              Повторить
            </button>
          </div>
        )}

        {chat.loaded && chat.messages.length === 0 && !chat.pending && (
          <div className="mt-4 flex flex-wrap gap-2" data-testid="chat-suggestions">
            {suggestions.map((s, i) => (
              <motion.button
                key={s}
                type="button"
                initial={reduce ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: EASE, delay: 0.05 * i }}
                onClick={() => void chat.send(s)}
                className="rounded-[2px] border border-line-strong bg-card px-3 py-1.5 text-left text-[13px] text-ink-2 transition-colors duration-150 hover:border-accent hover:text-accent-ink"
              >
                {s}
              </motion.button>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="shrink-0 border-t border-line p-3"
      >
        <div className="flex items-end gap-2 rounded-[4px] border border-line-strong bg-card p-1.5 pl-3 transition-[border-color] duration-150 focus-within:border-accent">
          <label htmlFor="chat-input" className="sr-only">
            Ваш вопрос
          </label>
          <textarea
            id="chat-input"
            ref={inputRef}
            rows={1}
            value={draft}
            maxLength={1000}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="Спросите о цене или записи"
            className="max-h-[120px] min-h-[36px] flex-1 resize-none bg-transparent py-2 text-[14px] leading-[20px] text-ink placeholder:text-ink-3 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim() || chat.pending}
            aria-label="Отправить"
            className="grid size-9 shrink-0 place-items-center rounded-[2px] bg-accent text-white transition-[background-color,opacity,transform] duration-150 hover:bg-accent-ink active:scale-[0.96] disabled:opacity-40"
          >
            <ArrowUp size={18} strokeWidth={1.75} />
          </button>
        </div>
      </form>
    </div>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  return (
    <div className={`flex ${role === "user" ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-[4px] px-3.5 py-2.5 text-[14px] leading-[20px] ${
          role === "user" ? "bg-accent text-white" : "bg-raised text-ink"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

function AssistantMessage({ message }: { message: ChatMessage }) {
  const label =
    message.source === "base"
      ? { icon: BookOpen, text: "Из базы ответов сервиса" }
      : message.source === "ai"
        ? { icon: Sparkles, text: "Ответ ассистента, мастер проверит" }
        : null;
  return (
    <div className="mt-3" data-testid="assistant-message" data-source={message.source ?? ""}>
      <Bubble role="assistant">{message.content}</Bubble>
      {label && (
        <p className="mt-1 flex items-center gap-1.5 pl-1 text-[12px] text-ink-3">
          <label.icon size={12} strokeWidth={1.5} />
          {label.text}
        </p>
      )}
    </div>
  );
}

function UserMessage({
  message,
  editing,
  disabled,
  onEdit,
  onCancel,
  onSave,
  onDelete,
}: {
  message: ChatMessage;
  editing: boolean;
  disabled: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (text: string) => void;
  onDelete: () => void;
}) {
  const [value, setValue] = useState(message.content);
  useEffect(() => setValue(message.content), [message.content, editing]);

  if (editing) {
    return (
      <form
        className="mt-3 flex flex-col items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(value);
        }}
      >
        <textarea
          autoFocus
          aria-label="Изменить сообщение"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onCancel();
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSave(value);
            }
          }}
          className="w-[85%] resize-none rounded-[4px] border border-accent bg-card px-3.5 py-2.5 text-[14px] leading-[20px] text-ink focus:outline-none"
          rows={2}
        />
        <div className="flex gap-1">
          <button
            type="button"
            onClick={onCancel}
            className="h-8 rounded-[2px] px-3 text-[13px] text-ink-2 hover:bg-raised"
          >
            Отмена
          </button>
          <button
            type="submit"
            className="inline-flex h-8 items-center gap-1.5 rounded-[2px] bg-accent px-3 text-[13px] text-white"
          >
            <Check size={14} strokeWidth={1.75} />
            Сохранить
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="group mt-3" data-testid="user-message">
      <Bubble role="user">{message.content}</Bubble>
      <div className="mt-1 flex items-center justify-end gap-0.5 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
        {message.editedAt && <span className="mr-1 text-[12px] text-ink-3">изменено</span>}
        <button
          type="button"
          onClick={onEdit}
          disabled={disabled}
          aria-label="Изменить сообщение"
          className="grid size-7 place-items-center rounded-[2px] text-ink-3 transition-colors duration-150 hover:bg-raised hover:text-ink disabled:opacity-40"
        >
          <Pencil size={14} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={disabled}
          aria-label="Удалить сообщение"
          className="grid size-7 place-items-center rounded-[2px] text-ink-3 transition-colors duration-150 hover:bg-raised hover:text-negative disabled:opacity-40"
        >
          <Trash2 size={14} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
