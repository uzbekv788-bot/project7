"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type DragEvent } from "react";
import { AppHeader } from "@/components/shell/app-header";
import {
  Button,
  Field,
  Input,
  SegmentedControl,
  Select,
  Slider,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@/components/ui";
import type { GenerateRequest, ProvidersResponse } from "@/core/ai/contract";
import { listStyles } from "@/core/styles/builtin";
import { useGeneration } from "@/store/generation";
import { useAiPrefs } from "@/store/ai-prefs";
import { cn } from "@/lib/cn";

type Tab = "prompt" | "text" | "file";

const IMPORT_LATER = /\.(docx|pdf|pptx)$/i;
const MAX_TEXT = 120_000;

export function NewForm() {
  const router = useRouter();
  const start = useGeneration((s) => s.start);
  const styles = listStyles();

  const [tab, setTab] = useState<Tab>("prompt");
  const [prompt, setPrompt] = useState("");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [slideCount, setSlideCount] = useState(8);
  const [mode, setMode] = useState<"preserve" | "rewrite">("rewrite");
  const [styleId, setStyleId] = useState("editorial");
  const [language, setLanguage] = useState<"ru" | "en">("ru");
  const provider = useAiPrefs((s) => s.provider);
  const setProvider = useAiPrefs((s) => s.setProvider);
  const fallback = useAiPrefs((s) => s.fallback);
  const [providers, setProviders] = useState<ProvidersResponse | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileId = useId();

  useEffect(() => {
    fetch("/api/providers")
      .then((r) => (r.ok ? (r.json() as Promise<ProvidersResponse>) : null))
      .then(setProviders)
      .catch(() => setProviders(null));
  }, []);

  const source = tab === "prompt" ? prompt.trim() : text.trim();
  const canSubmit = tab === "prompt" ? prompt.trim().length >= 3 : text.trim().length >= 20;

  async function readFile(file: File) {
    setFileNote(null);
    if (IMPORT_LATER.test(file.name)) {
      setFileName(file.name);
      setText("");
      setFileNote("Импорт DOCX, PDF и PPTX появится на этапе 9. Сейчас поддерживаются .txt и .md.");
      return;
    }
    if (!/\.(txt|md)$/i.test(file.name)) {
      setFileNote("Этот формат не поддерживается.");
      return;
    }
    const content = (await file.text()).slice(0, MAX_TEXT);
    setFileName(file.name);
    setText(content);
    if (!title) setTitle(file.name.replace(/\.(txt|md)$/i, ""));
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) void readFile(f);
  }

  function submit() {
    const req: GenerateRequest = {
      source: {
        kind: tab === "prompt" ? "prompt" : "text",
        text: source,
        title: title.trim() || undefined,
      },
      mode: tab === "prompt" ? "rewrite" : mode,
      slideCount,
      styleId,
      language,
      provider,
      fallback,
    };
    void start(req);
    router.push("/new/run");
  }

  const providerHint = !providers
    ? null
    : providers.mock
      ? "Режим разработки: ответы детерминированные, без обращения к модели."
      : providers.providers.every((p) => !p.configured)
        ? "Ключи провайдеров не заданы в .env. Генерация недоступна."
        : null;

  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto max-w-[1120px] px-4 pb-24 pt-8 sm:px-6 lg:pt-12">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Новая презентация</h1>
        <p className="mt-2 max-w-xl text-muted">
          Опишите тему, вставьте текст или загрузите файл. Слайды появятся по одному.
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section aria-label="Источник материала" className="min-w-0">
            <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
              <TabsList>
                <TabsTrigger value="prompt">Промпт</TabsTrigger>
                <TabsTrigger value="text">Текст</TabsTrigger>
                <TabsTrigger value="file">Файл</TabsTrigger>
              </TabsList>

              <TabsContent value="prompt" className="pt-5">
                <Field htmlFor="prompt" label="Тема и пожелания">
                  <Textarea
                    id="prompt"
                    rows={6}
                    maxLength={4000}
                    placeholder="Например: итоги третьего квартала для совета директоров, акцент на удержании клиентов"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                  />
                  <p className="text-xs text-subtle">{prompt.length} / 4000</p>
                </Field>
              </TabsContent>

              <TabsContent value="text" className="pt-5">
                <Field htmlFor="text" label="Исходный текст">
                  <Textarea
                    id="text"
                    rows={12}
                    maxLength={MAX_TEXT}
                    placeholder="Вставьте статью, отчёт или заметки"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                  <p className="text-xs text-subtle">
                    {text.length.toLocaleString("ru-RU")} / {MAX_TEXT.toLocaleString("ru-RU")}
                  </p>
                </Field>
              </TabsContent>

              <TabsContent value="file" className="pt-5">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                  className={cn(
                    "flex flex-col items-center justify-center gap-3 rounded-[12px] border border-dashed border-line-strong bg-surface px-6 py-12 text-center transition-colors duration-200",
                    dragging && "border-accent bg-accent-soft",
                  )}
                >
                  <p className="font-medium">Перетащите файл сюда</p>
                  <p className="text-sm text-muted">.txt или .md · DOCX, PDF и PPTX — на этапе 9</p>
                  <label
                    htmlFor={fileId}
                    className="cursor-pointer text-sm font-medium text-accent underline-offset-4 hover:underline"
                  >
                    Выбрать файл
                    <input
                      id={fileId}
                      type="file"
                      accept=".txt,.md,.docx,.pdf,.pptx"
                      className="sr-only"
                      aria-label="Выбрать файл"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void readFile(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {fileName ? <p className="text-sm text-muted">Файл: {fileName}</p> : null}
                  {fileNote ? (
                    <p role="status" className="max-w-md text-sm text-warning">
                      {fileNote}
                    </p>
                  ) : null}
                </div>
                {text && tab === "file" ? (
                  <p className="mt-3 text-xs text-subtle">
                    Загружено символов: {text.length.toLocaleString("ru-RU")}
                  </p>
                ) : null}
              </TabsContent>
            </Tabs>
          </section>

          <aside aria-label="Параметры" className="flex min-w-0 flex-col gap-6">
            <Field htmlFor="title" label="Название (необязательно)">
              <Input
                id="title"
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Определяется из материала"
              />
            </Field>

            <Slider
              label="Количество слайдов"
              value={slideCount}
              onValueChange={setSlideCount}
              min={3}
              max={20}
              step={1}
              formatValue={(v) => String(v)}
            />

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Текст</span>
              <SegmentedControl
                label="Режим обработки текста"
                value={mode}
                onValueChange={setMode}
                options={[
                  { value: "preserve", label: "Сохранить" },
                  { value: "rewrite", label: "Переработать" },
                ]}
              />
              <p className="text-xs text-subtle">
                {mode === "preserve"
                  ? "Формулировки исходника сохраняются дословно."
                  : "AI перерабатывает текст под слайды."}
              </p>
            </div>

            <Field htmlFor="style" label="Стиль">
              <Select
                value={styleId}
                onValueChange={setStyleId}
                ariaLabel="Стиль"
                options={styles.map((s) => ({ value: s.id, label: s.name, hint: s.description }))}
              />
            </Field>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Язык презентации</span>
              <SegmentedControl
                label="Язык презентации"
                value={language}
                onValueChange={setLanguage}
                options={[
                  { value: "ru", label: "Русский" },
                  { value: "en", label: "English" },
                ]}
              />
            </div>

            <Field htmlFor="provider" label="Модель">
              <Select
                value={provider}
                onValueChange={(v) => setProvider(v as "auto" | "gemini" | "groq")}
                ariaLabel="Модель"
                options={[
                  { value: "auto", label: "Авто", hint: "Gemini, при сбое — Groq" },
                  { value: "gemini", label: "Gemini" },
                  { value: "groq", label: "Groq" },
                ]}
              />
              {providerHint ? <p className="text-xs text-subtle">{providerHint}</p> : null}
            </Field>

            <Button variant="primary" size="lg" className="w-full" disabled={!canSubmit} onClick={submit}>
              Создать презентацию
            </Button>
            {!canSubmit ? (
              <p className="-mt-3 text-xs text-subtle">
                {tab === "prompt"
                  ? "Опишите тему, минимум 3 символа."
                  : "Вставьте текст, минимум 20 символов."}
              </p>
            ) : null}
          </aside>
        </div>
      </main>
    </>
  );
}
