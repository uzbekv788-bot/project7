"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { motion } from "motion/react";
import { AppHeader } from "@/components/shell/app-header";
import { SlideView } from "@/components/slide/slide-view";
import { Badge, Button, Skeleton } from "@/components/ui";
import { LAYOUT_META } from "@/core/layout/layouts";
import { getStyle } from "@/core/styles/builtin";
import { useGeneration } from "@/store/generation";
import { cn } from "@/lib/cn";

const MODEL_NAME: Record<string, string> = { gemini: "Gemini", groq: "Groq", mock: "Mock" };

export function RunView() {
  const router = useRouter();
  const s = useGeneration();
  const style = getStyle(s.request?.styleId ?? "editorial");
  const total = s.request?.slideCount ?? 0;
  const locale = s.request?.language === "en" ? "en-US" : "ru-RU";

  // Open the editor once the deck is saved and the run is complete.
  useEffect(() => {
    if (s.status !== "done" || !s.deckId) return;
    const t = window.setTimeout(() => router.push(`/p/${s.deckId}`), 900);
    return () => window.clearTimeout(t);
  }, [s.status, s.deckId, router]);

  if (s.status === "idle" || !s.request) {
    return (
      <>
        <AppHeader />
        <main id="main" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
          <h1 className="text-xl font-semibold">Нет активной генерации</h1>
          <p className="mt-2 text-muted">Запустите создание презентации с новой страницы.</p>
          <Link
            href="/new"
            className="mt-6 inline-block text-sm font-medium text-accent underline-offset-4 hover:underline"
          >
            К форме создания
          </Link>
        </main>
      </>
    );
  }

  const running = s.status === "running";
  const planLength = s.plan.length || total;
  const count = s.inputs.length;
  const modelLabel = s.meta
    ? `${MODEL_NAME[s.meta.provider] ?? s.meta.provider} · ${s.meta.model}`
    : "Подключаем модель…";

  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:pt-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-muted" aria-live="polite">
              {running
                ? `Создаём слайды: ${count} из ${planLength}`
                : s.status === "done"
                  ? "Презентация готова"
                  : s.status === "cancelled"
                    ? "Генерация остановлена"
                    : "Генерация не удалась"}
            </p>
            <h1 className="mt-1 truncate text-2xl font-semibold tracking-[-0.02em]">
              {s.title || "Новая презентация"}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="neutral" aria-label={`Модель: ${modelLabel}`}>
              {modelLabel}
            </Badge>
            {running ? (
              <Button variant="secondary" onClick={() => s.cancel()}>
                Остановить
              </Button>
            ) : s.deckId ? (
              <Button variant="primary" onClick={() => router.push(`/p/${s.deckId}`)}>
                Открыть презентацию
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => router.push("/new")}>
                Вернуться к форме
              </Button>
            )}
          </div>
        </header>

        {s.error ? (
          <p
            role="alert"
            className="mt-6 rounded-[10px] border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            {s.error}
          </p>
        ) : null}

        <ol
          className="mt-8 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 xl:grid-cols-3"
          aria-label="Слайды"
        >
          {Array.from({ length: planLength }, (_, i) => {
            const preview = s.previews[i];
            const item = s.plan[i];
            const received = Boolean(preview);
            return (
              <li key={i}>
                <div className="mb-2 flex items-center justify-between text-xs text-subtle">
                  <span className="tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <span className="truncate">
                    {item ? LAYOUT_META[item.layoutHint as keyof typeof LAYOUT_META]?.name : ""}
                  </span>
                </div>
                {received ? (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.32, ease: [0.2, 0, 0, 1] }}
                    className="overflow-hidden rounded-[10px] ring-1 ring-line"
                  >
                    <SlideView slide={preview!} style={style} locale={locale} />
                  </motion.div>
                ) : (
                  <div
                    className={cn(
                      "relative flex aspect-video flex-col justify-end gap-2 overflow-hidden rounded-[10px] bg-surface-2 p-5 ring-1 ring-line",
                    )}
                    aria-label={`Слайд ${i + 1}: ожидание`}
                  >
                    {item ? <p className="text-sm font-medium text-muted">{item.intent}</p> : null}
                    <Skeleton className="h-3 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                    {running && i === count ? (
                      <span
                        className="absolute right-4 top-4 size-2 animate-pulse rounded-full bg-accent"
                        aria-hidden
                      />
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {s.warnings.length ? (
          <ul className="mt-6 text-sm text-warning">
            {s.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        ) : null}
      </main>
    </>
  );
}
