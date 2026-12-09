"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Copy, History, MoreHorizontal, Pencil, Play, Trash2 } from "lucide-react";
import { IconButton, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui";
import type { Deck } from "@/core/model/types";
import { getStyle } from "@/core/styles/builtin";
import { plural, relativeTime } from "@/lib/format";
import { DeckThumb } from "./deck-thumb";

export function ProjectCard({
  deck,
  onRename,
  onDuplicate,
  onDelete,
  onHistory,
}: {
  deck: Deck;
  onRename: (title: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onHistory: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(deck.title);
  const inputRef = useRef<HTMLInputElement>(null);
  const renameFromMenu = useRef(false);
  const href = `/p/${deck.id}`;
  const n = deck.slides.length;

  useEffect(() => {
    if (editing) {
      setDraft(deck.title);
      requestAnimationFrame(() => inputRef.current?.select());
    }
  }, [editing, deck.title]);

  const commit = () => {
    setEditing(false);
    if (draft.trim() && draft.trim() !== deck.title) onRename(draft.trim());
  };

  return (
    <article
      className="group relative min-w-0"
      data-testid="project-card"
      data-deck={deck.id}
      onKeyDown={(e) => {
        // F2 renames the focused card (keydown bubbles up from the focused link).
        if (e.key === "F2" && !editing) {
          e.preventDefault();
          setEditing(true);
        }
      }}
    >
      <Link
        href={href}
        aria-label={`Открыть «${deck.title}»`}
        className="block rounded-md outline-none ring-offset-2 ring-offset-bg transition-[box-shadow,transform] duration-[var(--dur-2)] ease-out focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
      >
        <div className="overflow-hidden rounded-md border border-line bg-surface shadow-sm transition-[box-shadow,transform,border-color] duration-[var(--dur-2)] ease-out group-hover:-translate-y-0.5 group-hover:border-line-strong group-hover:shadow-pop">
          <DeckThumb deck={deck} className="rounded-none" />
        </div>
      </Link>
      <div className="mt-3 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {editing ? (
            <input
              ref={inputRef}
              value={draft}
              aria-label="Название презентации"
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === "Enter") commit();
                if (e.key === "Escape") setEditing(false);
              }}
              maxLength={160}
              className="-mx-1 -my-0.5 w-full rounded-sm border border-accent bg-surface px-1 py-0.5 text-sm font-medium text-fg outline-none ring-[3px] ring-[var(--ring)]"
            />
          ) : (
            <h3
              className="truncate text-sm font-medium text-fg"
              title={deck.title}
              onDoubleClick={() => setEditing(true)}
            >
              {deck.title}
            </h3>
          )}
          <p className="tnum mt-0.5 truncate text-xs text-muted">
            {n} {plural(n, ["слайд", "слайда", "слайдов"])} · {getStyle(deck.styleId).name} ·{" "}
            {relativeTime(deck.updatedAt)}
          </p>
        </div>
        <Menu>
          <MenuTrigger asChild>
            <IconButton
              label={`Действия с «${deck.title}»`}
              size="sm"
              className="-mr-1 opacity-70 group-hover:opacity-100 data-[state=open]:opacity-100"
            >
              <MoreHorizontal />
            </IconButton>
          </MenuTrigger>
          <MenuContent
            onCloseAutoFocus={(e) => {
              // Keep focus in the rename field instead of returning it to the menu button.
              if (renameFromMenu.current) {
                e.preventDefault();
                renameFromMenu.current = false;
                inputRef.current?.focus();
              }
            }}
          >
            <MenuItem icon={<Play />} onSelect={() => window.location.assign(`${href}/present`)}>
              Показ
            </MenuItem>
            <MenuItem
              icon={<Pencil />}
              shortcut={["F2"]}
              onSelect={() => {
                renameFromMenu.current = true;
                setEditing(true);
              }}
            >
              Переименовать
            </MenuItem>
            <MenuItem icon={<Copy />} onSelect={onDuplicate}>
              Дублировать
            </MenuItem>
            <MenuItem icon={<History />} onSelect={onHistory}>
              История версий
            </MenuItem>
            <MenuSeparator />
            <MenuItem icon={<Trash2 />} danger onSelect={onDelete}>
              Удалить
            </MenuItem>
          </MenuContent>
        </Menu>
      </div>
    </article>
  );
}
