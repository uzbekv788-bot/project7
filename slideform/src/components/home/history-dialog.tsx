"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { SlideView } from "@/components/slide/slide-view";
import { Button, DialogContent, DialogRoot, Skeleton, toast } from "@/components/ui";
import type { Deck } from "@/core/model/types";
import { getStyle } from "@/core/styles/builtin";
import type { SnapshotRecord } from "@/store/db";
import { listSnapshots, restoreSnapshot } from "@/store/projects-repo";
import { cn } from "@/lib/cn";
import { dateTime, plural } from "@/lib/format";

export function HistoryDialog({
  deck,
  open,
  onOpenChange,
  onRestored,
}: {
  deck: Deck | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRestored: (deck: Deck) => void;
}) {
  const [snaps, setSnaps] = useState<SnapshotRecord[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !deck) return;
    setSnaps(null);
    listSnapshots(deck.id).then((s) => {
      setSnaps(s);
      setSelected(s[0]?.id ?? null);
    });
  }, [open, deck]);

  const snap = snaps?.find((s) => s.id === selected) ?? null;
  const style = snap ? getStyle(snap.deck.styleId) : null;

  const restore = async () => {
    if (!snap) return;
    setBusy(true);
    const restored = await restoreSnapshot(snap.id);
    setBusy(false);
    if (restored) {
      onRestored(restored);
      onOpenChange(false);
      toast({
        title: "Версия восстановлена",
        description: "Текущее состояние сохранено в истории",
        tone: "ok",
      });
    }
  };

  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="xl"
        title="История версий"
        description={
          deck
            ? `«${deck.title}» · снимки создаются при генерации, перед массовыми AI-правками и при восстановлении`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Закрыть
            </Button>
            <Button
              variant="primary"
              leftIcon={<RotateCcw className="size-4" />}
              disabled={!snap}
              loading={busy}
              onClick={restore}
            >
              Восстановить эту версию
            </Button>
          </>
        }
      >
        <div className="grid min-h-[360px] gap-5 md:grid-cols-[260px_1fr]">
          <ul className="flex flex-col gap-1 md:max-h-[60vh] md:overflow-auto" aria-label="Версии">
            {snaps === null ? (
              Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-14" />)
            ) : snaps.length === 0 ? (
              <li className="text-sm text-muted">Пока нет сохранённых версий.</li>
            ) : (
              snaps.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(s.id)}
                    aria-current={s.id === selected}
                    className={cn(
                      "w-full rounded-md px-3 py-2 text-left transition-colors duration-[var(--dur-1)]",
                      s.id === selected ? "bg-accent-soft" : "hover:bg-surface-2",
                    )}
                  >
                    <span
                      className={cn(
                        "block text-sm font-medium",
                        s.id === selected ? "text-accent" : "text-fg",
                      )}
                    >
                      {s.label}
                    </span>
                    <span className="tnum block text-xs text-muted">
                      {dateTime(s.createdAt)} · {s.deck.slides.length}{" "}
                      {plural(s.deck.slides.length, ["слайд", "слайда", "слайдов"])}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
          <div className="min-w-0">
            {snap && style ? (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                {snap.deck.slides.slice(0, 9).map((sl) => (
                  <SlideView key={sl.id} slide={sl} style={style} className="border border-line" />
                ))}
              </div>
            ) : null}
            {snap && snap.deck.slides.length > 9 ? (
              <p className="mt-3 text-xs text-muted">и ещё {snap.deck.slides.length - 9}</p>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </DialogRoot>
  );
}
