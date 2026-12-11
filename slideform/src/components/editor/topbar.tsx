"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Clock,
  Image as ImageIcon,
  Minus,
  Plus,
  Redo2,
  Table2,
  Type,
  Undo2,
  BarChart3,
  Network,
  Maximize2,
} from "lucide-react";
import {
  IconButton,
  Button,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Tooltip,
  Input,
} from "@/components/ui";
import { useEditor } from "@/store/editor";
import { useAiPrefs } from "@/store/ai-prefs";
import { insertElement } from "@/store/commands";
import { SegmentedControl, Switch } from "@/components/ui";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { Logo } from "@/components/shell/logo";
import { cn } from "@/lib/cn";

export function EditorTopbar({ onImagePick }: { onImagePick: () => void }) {
  const title = useEditor((s) => s.deck?.title ?? "");
  const canUndo = useEditor((s) => s.history.past.length > 0);
  const canRedo = useEditor((s) => s.history.future.length > 0);
  const save = useEditor((s) => s.saveState);
  const zoom = useEditor((s) => s.zoom);
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-3">
      <Link
        href="/"
        className="flex shrink-0 items-center gap-1.5 rounded-sm text-sm text-muted hover:text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
      >
        <ArrowLeft className="size-4" aria-hidden />
        <span className="hidden sm:inline">Проекты</span>
      </Link>
      <span className="h-5 w-px bg-line" aria-hidden />
      <Logo />
      <span className="h-5 w-px bg-line" aria-hidden />
      <TitleEdit title={title} />

      <div className="ml-2 flex items-center gap-0.5">
        <Tooltip content="Отменить" shortcut={["⌘", "Z"]}>
          <IconButton label="Отменить" disabled={!canUndo} onClick={() => useEditor.getState().undo()}>
            <Undo2 />
          </IconButton>
        </Tooltip>
        <Tooltip content="Повторить" shortcut={["⌘", "⇧", "Z"]}>
          <IconButton label="Повторить" disabled={!canRedo} onClick={() => useEditor.getState().redo()}>
            <Redo2 />
          </IconButton>
        </Tooltip>
      </div>

      <Menu>
        <MenuTrigger asChild>
          <Button size="sm" variant="outline" leftIcon={<Plus />}>
            Вставить
          </Button>
        </MenuTrigger>
        <MenuContent align="start">
          <MenuItem icon={<Type />} onSelect={() => insertElement("text")}>
            Текст
          </MenuItem>
          <MenuItem icon={<ImageIcon />} onSelect={onImagePick}>
            Изображение
          </MenuItem>
          <MenuItem icon={<Table2 />} onSelect={() => insertElement("table")}>
            Таблица
          </MenuItem>
          <MenuItem icon={<BarChart3 />} onSelect={() => insertElement("chart")}>
            Диаграмма
          </MenuItem>
          <MenuItem icon={<Network />} onSelect={() => insertElement("diagram")}>
            Схема
          </MenuItem>
        </MenuContent>
      </Menu>

      <div className="ml-auto flex items-center gap-2">
        <ModelControl />
        <SaveIndicator state={save} />
        <div className="flex items-center rounded-md border border-line" role="group" aria-label="Масштаб">
          <IconButton size="sm" label="Уменьшить" onClick={() => useEditor.getState().setZoom(zoom - 0.1)}>
            <Minus />
          </IconButton>
          <button
            type="button"
            onClick={() => useEditor.getState().setZoom(1)}
            className="tnum w-12 text-center text-xs text-muted hover:text-fg"
            aria-label="Сбросить масштаб"
          >
            {Math.round(zoom * 100)}%
          </button>
          <IconButton size="sm" label="Увеличить" onClick={() => useEditor.getState().setZoom(zoom + 0.1)}>
            <Plus />
          </IconButton>
        </div>
        <IconButton size="sm" label="По размеру окна" onClick={() => useEditor.getState().setZoom(1)}>
          <Maximize2 />
        </IconButton>
        <ThemeToggle />
      </div>
    </header>
  );
}

/** Model choice and fallback switch (stage 6.4). Hidden below lg; the panel repeats it on smaller screens. */
export function ModelControl() {
  const provider = useAiPrefs((s) => s.provider);
  const setProvider = useAiPrefs((s) => s.setProvider);
  const fallback = useAiPrefs((s) => s.fallback);
  const setFallback = useAiPrefs((s) => s.setFallback);
  return (
    <div className="hidden items-center gap-3 lg:flex">
      <SegmentedControl
        size="sm"
        label="Модель ИИ"
        value={provider}
        onValueChange={setProvider}
        options={[
          { value: "auto", label: "Авто" },
          { value: "gemini", label: "Gemini" },
          { value: "groq", label: "Groq" },
        ]}
      />
      <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
        <Switch checked={fallback} onCheckedChange={setFallback} label="Запасной провайдер" />
      </label>
    </div>
  );
}

function SaveIndicator({ state }: { state: ReturnType<typeof useEditor.getState>["saveState"] }) {
  const map = {
    saved: { text: "Сохранено", icon: <Check className="size-3.5" />, cls: "text-ok" },
    saving: { text: "Сохранение…", icon: <Clock className="size-3.5" />, cls: "text-muted" },
    dirty: { text: "Не сохранено", icon: <Clock className="size-3.5" />, cls: "text-muted" },
    error: { text: "Ошибка сохранения", icon: <Clock className="size-3.5" />, cls: "text-danger" },
  } as const;
  const m = map[state];
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn("hidden items-center gap-1 text-xs md:inline-flex", m.cls)}
    >
      {m.icon}
      {m.text}
    </span>
  );
}

function TitleEdit({ title }: { title: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  if (!editing)
    return (
      <button
        type="button"
        data-testid="deck-title"
        onClick={() => {
          setDraft(title);
          setEditing(true);
        }}
        className="min-w-0 max-w-[32ch] truncate rounded-sm px-1.5 py-1 text-sm font-medium hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
        title="Переименовать"
      >
        {title}
      </button>
    );
  const commit = () => {
    setEditing(false);
    const v = draft.trim();
    if (!v || v === title) return;
    useEditor.getState().apply("Переименование", (d) => {
      d.title = v;
    });
  };
  return (
    <Input
      autoFocus
      aria-label="Название презентации"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") {
          setDraft(title);
          setEditing(false);
        }
      }}
      className="h-8 w-64 text-sm"
    />
  );
}
