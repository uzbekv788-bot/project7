"use client";

import { useRef } from "react";
import { Button, SegmentedControl, Textarea } from "@/components/ui";
import type { Scope } from "@/core/ai/scope";
import { textTargets } from "@/core/ai/compact";
import { PROVIDER_NAME } from "@/core/ai/labels";
import { useAiEdit } from "@/store/ai-edit";
import { useEditor } from "@/store/editor";
import { cn } from "@/lib/cn";

const QUICK: { label: string; command: string; needsText?: boolean }[] = [
  { label: "Сократить", command: "сократи", needsText: true },
  { label: "Расширить", command: "расширь", needsText: true },
  { label: "Перевести", command: "переведи на английский", needsText: true },
  { label: "Сменить тон", command: "смени тон на деловой", needsText: true },
  { label: "В график", command: "преврати в график" },
  { label: "В таблицу", command: "преврати в таблицу" },
  { label: "Добавить слайд", command: "добавь слайд" },
];

export function AiPanel() {
  const deck = useEditor((s) => s.deck);
  const slideId = useEditor((s) => s.slideId);
  const selection = useEditor((s) => s.selection);
  const slide = deck?.slides.find((s) => s.id === slideId) ?? deck?.slides[0];

  const scope = useAiEdit((s) => s.scope);
  const command = useAiEdit((s) => s.command);
  const status = useAiEdit((s) => s.status);
  const result = useAiEdit((s) => s.result);
  const error = useAiEdit((s) => s.error);
  const history = useAiEdit((s) => s.history);
  const { run, setScope, setCommand, clearResult } = useAiEdit.getState();

  const textIds = slide ? textTargets(selection, slide.elements) : [];
  const hasText = textIds.length > 0;

  const targetIds = (s: Scope): string[] => {
    if (!deck || !slide) return [];
    if (s === "element") return textIds;
    if (s === "slide") return [slide.id];
    return deck.slides.map((x) => x.id);
  };

  const send = (text = command) => {
    const s = useAiEdit.getState().scope;
    void run(s, text, targetIds(s));
  };

  const busy = status === "running";
  const elementAvailable = hasText;
  const textRef = useRef<HTMLTextAreaElement>(null);

  return (
    <section aria-label="AI-команды" className="flex flex-col gap-5 p-4">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Область</span>
        <SegmentedControl<Scope>
          size="sm"
          label="Область применения AI"
          value={scope}
          onValueChange={setScope}
          options={[
            {
              value: "element",
              label: "Блок",
              ariaLabel: elementAvailable ? "Блок" : "Блок (выделите текстовый блок)",
            },
            { value: "slide", label: "Слайд" },
            { value: "deck", label: "Колода" },
          ]}
        />
        <p className="text-xs text-subtle">
          {scope === "element"
            ? hasText
              ? `Выбрано текстовых блоков: ${textIds.length}`
              : "Выделите текстовый блок на слайде."
            : scope === "slide"
              ? "Команда относится к текущему слайду."
              : `Команда относится ко всем слайдам (${deck?.slides.length ?? 0}).`}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="ai-command" className="text-sm font-medium">
          Команда
        </label>
        <Textarea
          id="ai-command"
          ref={textRef}
          rows={3}
          maxLength={500}
          placeholder="Например: сделай короче и добавь цифры из таблицы"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              send();
            }
          }}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-subtle">Ctrl/⌘ + Enter — выполнить</span>
          <Button
            variant="primary"
            size="sm"
            loading={busy}
            disabled={!command.trim() || (scope === "element" && !hasText) || busy}
            onClick={() => send()}
          >
            Выполнить
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Быстрые команды</span>
        <div className="flex flex-wrap gap-1.5">
          {QUICK.map((q) => {
            const disabled = busy || (q.needsText ? !hasText : false);
            return (
              <button
                key={q.label}
                type="button"
                disabled={disabled}
                onClick={() => {
                  setCommand(q.command);
                  if (q.needsText) setScope("element");
                  else if (scope === "element" && !hasText) setScope("slide");
                  send(q.command);
                }}
                className={cn(
                  "rounded-full border border-line px-3 py-1.5 text-xs transition-colors duration-150 hover:bg-surface-2",
                  "disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]",
                )}
              >
                {q.label}
              </button>
            );
          })}
        </div>
      </div>

      <div aria-live="polite" className="min-h-0">
        {status === "running" ? <p className="text-sm text-muted">Думаю над правками…</p> : null}
        {error ? (
          <p
            role="alert"
            className="rounded-[10px] border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        ) : null}
        {status === "ready" && result ? (
          <div className="rounded-[10px] border border-line bg-surface-2 p-3">
            <p className="text-sm font-medium">{result.summary}</p>
            <p className="mt-1 text-xs text-muted">
              Ответил {PROVIDER_NAME[result.meta.provider] ?? result.meta.provider} · {result.meta.model}
            </p>
            <p className="mt-2 text-xs text-subtle">
              Применится одним шагом: отмена — Ctrl+Z. Сравнение «до/после» перед применением — в следующем
              шаге этапа.
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={clearResult}>
                Очистить
              </Button>
              <Button variant="primary" size="sm" onClick={() => void useAiEdit.getState().applyPending()}>
                Применить
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {history.length ? (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">История команд</span>
          <ul className="flex flex-col gap-1">
            {history.slice(0, 8).map((h) => (
              <li key={`${h.at}-${h.command}`}>
                <button
                  type="button"
                  onClick={() => {
                    setCommand(h.command);
                    setScope(h.scope);
                    textRef.current?.focus();
                  }}
                  className="w-full truncate rounded-[6px] px-2 py-1.5 text-left text-sm text-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
                  title={h.command}
                >
                  {h.command}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
