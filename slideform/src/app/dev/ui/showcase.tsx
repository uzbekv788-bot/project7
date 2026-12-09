"use client";

import { useState, type ReactNode } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Copy,
  Download,
  FileText,
  MoreHorizontal,
  Pencil,
  Plus,
  Redo2,
  MessageSquareText,
  Trash2,
  Undo2,
} from "lucide-react";
import { AppHeader } from "@/components/shell/app-header";
import {
  Badge,
  Button,
  ConfirmDialog,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  DialogContent,
  DialogRoot,
  DialogTrigger,
  Field,
  IconButton,
  Input,
  Kbd,
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuSub,
  MenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SegmentedControl,
  Select,
  Skeleton,
  Slider,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  Tooltip,
  toast,
} from "@/components/ui";

const SWATCHES = [
  "bg",
  "surface",
  "surface-2",
  "surface-3",
  "line",
  "line-strong",
  "fg",
  "muted",
  "subtle",
  "accent",
  "accent-soft",
  "ok",
  "warn",
  "danger",
  "canvas",
];

const FONTS: { family: string; role: string }[] = [
  { family: "Inter", role: "Интерфейс · Editorial / Swiss (текст)" },
  { family: "Inter Tight", role: "Swiss · заголовки" },
  { family: "Lora", role: "Editorial · заголовки" },
  { family: "Unbounded", role: "Noir · заголовки" },
  { family: "Manrope", role: "Noir · текст" },
  { family: "Alegreya", role: "Atelier · заголовки" },
  { family: "Alegreya Sans", role: "Atelier · текст" },
  { family: "IBM Plex Sans", role: "Data · заголовки и текст" },
  { family: "IBM Plex Mono", role: "Data · цифры" },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-10 first:border-t-0 first:pt-0">
      <h2 className="mb-5 text-2xs font-medium uppercase tracking-[0.08em] text-subtle">{title}</h2>
      {children}
    </section>
  );
}

export function Showcase() {
  const [fontSize, setFontSize] = useState(44);
  const [count, setCount] = useState(10);
  const [align, setAlign] = useState<"left" | "center" | "right">("left");
  const [provider, setProvider] = useState("auto");
  const [mode, setMode] = useState<"preserve" | "rewrite">("rewrite");
  const [fallback, setFallback] = useState(true);
  const [grid, setGrid] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <>
      <AppHeader>
        <Badge tone="accent">dev</Badge>
      </AppHeader>
      <main id="main" className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6">
        <header className="mb-12">
          <h1 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">Дизайн-система</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Тихий интерфейс, громкий контент. Нейтральная палитра, один акцент, чёткая типографика и короткие,
            предсказуемые анимации.
          </p>
        </header>

        <Section title="Цвета">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-8">
            {SWATCHES.map((s) => (
              <div key={s} className="min-w-0">
                <div
                  className="h-14 rounded-md border border-line"
                  style={{ background: `var(--${s})` }}
                  aria-hidden
                />
                <p className="mt-1.5 truncate font-mono text-2xs text-muted">--{s}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Типографика интерфейса">
          <div className="space-y-3">
            <p className="text-2xl font-semibold tracking-[-0.025em]">Презентации без шаблонной эстетики</p>
            <p className="text-xl font-semibold tracking-[-0.02em]">Заголовок раздела, 28 / 34</p>
            <p className="text-lg font-medium">Подзаголовок, 20 / 28</p>
            <p className="text-md">Основной крупный текст, 16 / 24</p>
            <p className="text-base">
              Основной текст интерфейса, 14 / 22. Съешь же ещё этих мягких французских булок.
            </p>
            <p className="text-sm text-muted">Вторичный текст, 13 / 20</p>
            <p className="tnum text-xs text-subtle">Подписи и метаданные, 12 / 16 · 09.12.2026 · 1 234 567</p>
          </div>
        </Section>

        <Section title="Шрифты слайдов (кириллица и латиница)">
          <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {FONTS.map((f) => (
              <div key={f.family} className="bg-surface p-5">
                <p className="text-xs text-subtle">{f.role}</p>
                <p className="mt-3 text-[28px] leading-[1.15]" style={{ fontFamily: `"${f.family}"` }}>
                  Рост выручки 42%
                </p>
                <p className="mt-2 text-[15px] text-muted" style={{ fontFamily: `"${f.family}"` }}>
                  Quarterly growth — <span className="font-semibold">Ж</span>{" "}
                  <span className="italic">курсив</span> 0123456789
                </p>
                <p className="mt-3 font-mono text-2xs text-subtle">{f.family}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Кнопки">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" leftIcon={<Plus className="size-4" />}>
              Создать презентацию
            </Button>
            <Button variant="secondary">Вторичная</Button>
            <Button variant="outline" leftIcon={<Download className="size-4" />}>
              Экспорт
            </Button>
            <Button variant="ghost">Отмена</Button>
            <Button variant="danger" leftIcon={<Trash2 className="size-4" />}>
              Удалить
            </Button>
            <Button variant="primary" loading>
              Генерация
            </Button>
            <Button disabled>Недоступно</Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="sm" variant="outline">
              Маленькая
            </Button>
            <Button size="md" variant="outline">
              Средняя
            </Button>
            <Button size="lg" variant="primary">
              Большая
            </Button>
            <span className="mx-2 h-6 w-px bg-line" aria-hidden />
            <Tooltip content="Отменить" shortcut={["Ctrl", "Z"]}>
              <IconButton label="Отменить">
                <Undo2 />
              </IconButton>
            </Tooltip>
            <Tooltip content="Повторить" shortcut={["Ctrl", "Shift", "Z"]}>
              <IconButton label="Повторить">
                <Redo2 />
              </IconButton>
            </Tooltip>
            <IconButton label="Добавить" variant="outline">
              <Plus />
            </IconButton>
            <IconButton label="Выбрано" active>
              <Pencil />
            </IconButton>
          </div>
        </Section>

        <Section title="Поля ввода">
          <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
            <Field label="Название" htmlFor="f-title" hint="Можно изменить позже">
              <Input id="f-title" placeholder="Стратегия 2027" />
            </Field>
            <Field label="С ошибкой" htmlFor="f-err" error="Минимум 3 символа">
              <Input id="f-err" defaultValue="AI" aria-invalid="true" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Промпт" htmlFor="f-prompt">
                <Textarea id="f-prompt" placeholder="О чём презентация? Аудитория, цель, ключевые тезисы…" />
              </Field>
            </div>
            <Field label="Модель">
              <Select
                ariaLabel="Модель"
                value={provider}
                onValueChange={setProvider}
                options={[
                  { value: "auto", label: "Авто", hint: "с fallback" },
                  { value: "gemini", label: "Gemini", hint: "генерация" },
                  { value: "groq", label: "Groq", hint: "быстрые правки" },
                ]}
              />
            </Field>
            <Field label="Режим обработки">
              <SegmentedControl
                label="Режим обработки"
                value={mode}
                onValueChange={setMode}
                className="w-full"
                options={[
                  { value: "preserve", label: "Сохранить текст" },
                  { value: "rewrite", label: "Переработать" },
                ]}
              />
            </Field>
            <Field label={`Количество слайдов: ${count}`}>
              <Slider label="Количество слайдов" min={3} max={20} value={count} onValueChange={setCount} />
            </Field>
            <Field label="Размер шрифта">
              <Slider
                label="Размер шрифта"
                min={12}
                max={120}
                value={fontSize}
                onValueChange={setFontSize}
                formatValue={(v) => `${v}`}
              />
            </Field>
            <div className="space-y-4 sm:col-span-2">
              <Switch
                checked={fallback}
                onCheckedChange={setFallback}
                label="Автоматический fallback"
                description="Переключаться на другого провайдера при ошибке или лимите"
              />
              <Switch checked={grid} onCheckedChange={setGrid} label="Привязка к сетке" />
            </div>
          </div>
          <div className="mt-6 flex items-center gap-4">
            <SegmentedControl
              label="Выравнивание"
              size="sm"
              value={align}
              onValueChange={setAlign}
              options={[
                { value: "left", label: <AlignLeft />, ariaLabel: "По левому краю" },
                { value: "center", label: <AlignCenter />, ariaLabel: "По центру" },
                { value: "right", label: <AlignRight />, ariaLabel: "По правому краю" },
              ]}
            />
            <p className="tnum text-muted" style={{ fontSize: fontSize / 3, textAlign: align }}>
              Аа {fontSize}
            </p>
          </div>
        </Section>

        <Section title="Вкладки">
          <Tabs defaultValue="props" className="max-w-md">
            <TabsList>
              <TabsTrigger value="props">Свойства</TabsTrigger>
              <TabsTrigger value="layout">Макет</TabsTrigger>
              <TabsTrigger value="style">Стиль</TabsTrigger>
              <TabsTrigger value="ai">
                <MessageSquareText /> AI
              </TabsTrigger>
            </TabsList>
            <TabsContent value="props" className="py-4 text-sm text-muted">
              Позиция, размер, шрифт выбранного элемента.
            </TabsContent>
            <TabsContent value="layout" className="py-4 text-sm text-muted">
              Галерея композиций слайда.
            </TabsContent>
            <TabsContent value="style" className="py-4 text-sm text-muted">
              Пять встроенных стилей и пользовательские.
            </TabsContent>
            <TabsContent value="ai" className="py-4 text-sm text-muted">
              Команды для блока, слайда или всей презентации.
            </TabsContent>
          </Tabs>
        </Section>

        <Section title="Меню, поповер, контекстное меню">
          <div className="flex flex-wrap items-start gap-4">
            <Menu>
              <MenuTrigger asChild>
                <Button variant="outline" rightIcon={<MoreHorizontal className="size-4" />}>
                  Действия
                </Button>
              </MenuTrigger>
              <MenuContent align="start">
                <MenuLabel>Проект</MenuLabel>
                <MenuItem icon={<Pencil />} shortcut={["F2"]}>
                  Переименовать
                </MenuItem>
                <MenuItem icon={<Copy />} shortcut={["Ctrl", "D"]}>
                  Дублировать
                </MenuItem>
                <MenuSub label="Экспорт" icon={<Download />}>
                  <MenuItem icon={<FileText />}>PDF</MenuItem>
                  <MenuItem icon={<FileText />}>PPTX</MenuItem>
                </MenuSub>
                <MenuCheckboxItem checked={grid} onCheckedChange={setGrid}>
                  Показывать сетку
                </MenuCheckboxItem>
                <MenuSeparator />
                <MenuItem icon={<Trash2 />} danger onSelect={() => setConfirmOpen(true)}>
                  Удалить
                </MenuItem>
              </MenuContent>
            </Menu>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">Поповер</Button>
              </PopoverTrigger>
              <PopoverContent className="w-72">
                <p className="text-sm font-medium">Размер шрифта</p>
                <Slider
                  className="mt-3"
                  label="Размер"
                  min={12}
                  max={120}
                  value={fontSize}
                  onValueChange={setFontSize}
                />
              </PopoverContent>
            </Popover>

            <ContextMenu>
              <ContextMenuTrigger className="flex h-24 w-64 select-none items-center justify-center rounded-md border border-dashed border-line-strong text-sm text-muted">
                Правый клик здесь
              </ContextMenuTrigger>
              <ContextMenuContent>
                <ContextMenuItem icon={<Copy />} shortcut={["Ctrl", "C"]}>
                  Копировать
                </ContextMenuItem>
                <ContextMenuItem icon={<Copy />} shortcut={["Ctrl", "D"]}>
                  Дублировать
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem icon={<Trash2 />} danger shortcut={["Del"]}>
                  Удалить
                </ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>
          </div>
        </Section>

        <Section title="Диалоги и уведомления">
          <div className="flex flex-wrap gap-3">
            <DialogRoot>
              <DialogTrigger asChild>
                <Button variant="outline">Открыть диалог</Button>
              </DialogTrigger>
              <DialogContent
                title="Переименовать презентацию"
                description="Название видно на главной и в экспортированных файлах."
                footer={<Button variant="primary">Сохранить</Button>}
              >
                <Input defaultValue="Стратегия 2027" aria-label="Название" />
              </DialogContent>
            </DialogRoot>
            <Button variant="outline" onClick={() => setConfirmOpen(true)}>
              Подтверждение удаления
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                toast({
                  title: "Презентация удалена",
                  action: { label: "Отменить", onClick: () => toast({ title: "Восстановлено", tone: "ok" }) },
                })
              }
            >
              Toast с отменой
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                toast({
                  title: "Gemini недоступен",
                  description: "Ответил Groq · openai/gpt-oss-120b",
                  tone: "warn",
                })
              }
            >
              Toast fallback
            </Button>
            <Button variant="outline" onClick={() => toast({ title: "Экспорт не удался", tone: "danger" })}>
              Toast ошибки
            </Button>
          </div>
          <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title="Удалить презентацию?"
            description="«Стратегия 2027» будет удалена вместе с историей версий."
            confirmLabel="Удалить"
            destructive
            onConfirm={() => toast({ title: "Презентация удалена", tone: "neutral" })}
          />
        </Section>

        <Section title="Бейджи, клавиши, загрузка">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>Черновик</Badge>
            <Badge tone="accent" dot>
              Gemini
            </Badge>
            <Badge tone="ok" dot>
              Сохранено
            </Badge>
            <Badge tone="warn" dot>
              Fallback
            </Badge>
            <Badge tone="danger">Ошибка</Badge>
            <span className="mx-2 h-5 w-px bg-line" aria-hidden />
            <Kbd>Ctrl</Kbd>
            <Kbd>Shift</Kbd>
            <Kbd>Z</Kbd>
          </div>
          <div className="mt-6 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i}>
                <Skeleton className="aspect-video w-full" />
                <Skeleton className="mt-2 h-3 w-3/4" />
                <Skeleton className="mt-1.5 h-3 w-1/2" />
              </div>
            ))}
          </div>
        </Section>
      </main>
    </>
  );
}
