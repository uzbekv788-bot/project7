"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FileStack, Plus, Search } from "lucide-react";
import { AppHeader } from "@/components/shell/app-header";
import { Button, ConfirmDialog, Input, Select, Skeleton, toast } from "@/components/ui";
import type { Deck } from "@/core/model/types";
import { createDemoDeck } from "@/store/factory";
import { useProjects } from "@/store/projects";
import { storageEstimate } from "@/store/projects-repo";
import { bytes, plural } from "@/lib/format";
import { HistoryDialog } from "./history-dialog";
import { ProjectCard } from "./project-card";

type Sort = "updated" | "created" | "title";

function matches(deck: Deck, q: string): boolean {
  if (!q) return true;
  const needle = q.toLocaleLowerCase("ru");
  if (deck.title.toLocaleLowerCase("ru").includes(needle)) return true;
  return deck.slides.some((s) => (s.content.title ?? "").toLocaleLowerCase("ru").includes(needle));
}

export function HomePage() {
  const router = useRouter();
  const { decks, loaded, error, load, add, rename, duplicate, remove, undoRemove, replace } = useProjects();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("updated");
  const [toDelete, setToDelete] = useState<Deck | null>(null);
  const [historyFor, setHistoryFor] = useState<Deck | null>(null);
  const [creatingDemo, setCreatingDemo] = useState(false);
  const [usage, setUsage] = useState<{ usage: number; quota: number } | null>(null);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (loaded) storageEstimate().then(setUsage);
  }, [loaded, decks.length]);

  const visible = useMemo(() => {
    const list = decks.filter((d) => matches(d, query.trim()));
    if (sort === "title") return [...list].sort((a, b) => a.title.localeCompare(b.title, "ru"));
    if (sort === "created") return [...list].sort((a, b) => b.createdAt - a.createdAt);
    return list;
  }, [decks, query, sort]);

  const openDemo = async () => {
    setCreatingDemo(true);
    try {
      const deck = await add(await createDemoDeck("ru", "editorial"));
      router.push(`/p/${deck.id}`);
    } finally {
      setCreatingDemo(false);
    }
  };

  const confirmDelete = async (deck: Deck) => {
    const deleted = await remove(deck.id);
    if (deleted)
      toast({
        title: `«${deck.title}» удалена`,
        action: { label: "Отменить", onClick: () => undoRemove(deleted) },
      });
  };

  return (
    <>
      <AppHeader>
        <Link
          href="/new"
          className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-3.5 text-sm font-medium text-accent-fg shadow-sm transition-[background-color,transform] duration-[var(--dur-1)] hover:bg-accent-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
        >
          <Plus className="size-4" aria-hidden />
          <span className="hidden sm:inline">Новая презентация</span>
          <span className="sm:hidden">Создать</span>
        </Link>
      </AppHeader>
      <main id="main" className="mx-auto max-w-[1280px] px-4 pb-16 pt-10 sm:px-6">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">Презентации</h1>
            {loaded && decks.length ? (
              <p className="tnum mt-1 text-sm text-muted">
                {decks.length} {plural(decks.length, ["проект", "проекта", "проектов"])}
              </p>
            ) : null}
          </div>
          {decks.length ? (
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1 sm:w-72">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Поиск"
                  aria-label="Поиск презентаций"
                  className="pl-9"
                />
              </div>
              <Select
                ariaLabel="Сортировка"
                className="w-40 shrink-0"
                value={sort}
                onValueChange={(v) => setSort(v as Sort)}
                options={[
                  { value: "updated", label: "Изменённые" },
                  { value: "created", label: "Созданные" },
                  { value: "title", label: "По названию" },
                ]}
              />
            </div>
          ) : null}
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
          >
            Не удалось открыть локальное хранилище: {error}. Проверьте, что браузер не в приватном режиме.
          </div>
        ) : !loaded ? (
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i}>
                <Skeleton className="aspect-video w-full" />
                <Skeleton className="mt-3 h-3.5 w-2/3" />
                <Skeleton className="mt-2 h-3 w-1/3" />
              </div>
            ))}
          </div>
        ) : decks.length === 0 ? (
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center rounded-lg border border-dashed border-line-strong px-6 py-20 text-center"
          >
            <span className="flex size-12 items-center justify-center rounded-lg bg-surface-2 text-muted">
              <FileStack className="size-6" aria-hidden />
            </span>
            <h2 className="mt-5 text-lg font-semibold">Здесь появятся ваши презентации</h2>
            <p className="mt-2 max-w-md text-sm text-muted">
              Опишите тему, вставьте текст или загрузите документ — Slideform соберёт раскадровку и сверстает
              слайды. Всё хранится только в этом браузере.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Link
                href="/new"
                className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-accent-fg transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
              >
                <Plus className="size-4" aria-hidden />
                Создать презентацию
              </Link>
              <Button variant="outline" size="lg" className="h-10" loading={creatingDemo} onClick={openDemo}>
                Открыть пример
              </Button>
            </div>
          </motion.section>
        ) : visible.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted">Ничего не найдено по запросу «{query}».</p>
        ) : (
          <motion.div layout className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <AnimatePresence initial={false} mode="popLayout">
              {visible.map((deck, i) => (
                <motion.div
                  key={deck.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.03 } }}
                  exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.16 } }}
                  transition={{ type: "spring", stiffness: 420, damping: 38 }}
                >
                  <ProjectCard
                    deck={deck}
                    onRename={(t) => rename(deck.id, t)}
                    onDuplicate={async () => {
                      const copy = await duplicate(deck.id);
                      if (copy) toast({ title: "Создана копия", description: copy.title, tone: "ok" });
                    }}
                    onDelete={() => setToDelete(deck)}
                    onHistory={() => setHistoryFor(deck)}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}

        {usage && loaded ? (
          <footer className="tnum mt-16 flex items-center gap-3 border-t border-line pt-4 text-xs text-subtle">
            <span>
              Хранилище браузера: {bytes(usage.usage)}
              {usage.quota ? ` из ${bytes(usage.quota)}` : ""}
            </span>
            {usage.quota ? (
              <span className="h-1 w-24 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                <span
                  className="block h-full rounded-full bg-muted"
                  style={{ width: `${Math.max(2, Math.min(100, (usage.usage / usage.quota) * 100))}%` }}
                />
              </span>
            ) : null}
          </footer>
        ) : null}
      </main>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Удалить презентацию?"
        description={
          toDelete
            ? `«${toDelete.title}» будет удалена вместе с историей версий. Действие можно отменить сразу после удаления.`
            : undefined
        }
        confirmLabel="Удалить"
        destructive
        onConfirm={() => toDelete && confirmDelete(toDelete)}
      />
      <HistoryDialog
        deck={historyFor}
        open={!!historyFor}
        onOpenChange={(o) => !o && setHistoryFor(null)}
        onRestored={(d) => replace(d)}
      />
    </>
  );
}
