"use client";

import { useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronsDown,
  ChevronsUp,
  Copy,
  Italic,
  List,
  ListOrdered,
  Trash2,
  Underline,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
import {
  Button,
  IconButton,
  Label,
  SegmentedControl,
  Select,
  Slider,
  Textarea,
  toast,
} from "@/components/ui";
import {
  diagramFrom,
  setChartData,
  setDiagram,
  setFit,
  setTableData,
  setTextProps,
  commitGesture,
  deleteSelection,
  duplicateSelection,
  zOrder,
  selectedElements,
} from "@/store/commands";
import { resolveColor } from "@/core/styles/resolve";
import { useEditor } from "@/store/editor";
import { LAYOUT_META } from "@/core/layout/layouts";
import type { ChartData, DiagramData, LayoutId, Slide, SlideElement, TextElement } from "@/core/model/types";
import type { FitNote } from "@/core/overflow/fit";
import { listStyles } from "@/core/styles/builtin";
import type { Style } from "@/core/styles/types";
import { useActiveText } from "./active-text";
import { DataGrid } from "./data-grid";
import { chartCells, chartFromCells } from "./chart-data";
import { cn } from "@/lib/cn";

export const NOTE_TEXT: Record<FitNote, string> = {
  scaled: "Шрифт уменьшен, чтобы текст поместился",
  compact: "Применена компактная плотность",
  "layout-changed": "Выбран более вместительный макет",
  split: "Материал перенесён на новый слайд",
  overflow: "Текст не помещается полностью",
};

export function notify(notes: FitNote[]) {
  const text = notes.map((n) => NOTE_TEXT[n]).filter(Boolean);
  if (!text.length) return;
  toast({
    title: "Слайд обновлён",
    description: text.join(". "),
    tone: notes.includes("overflow") ? "warn" : "neutral",
  });
}

const CHART_TYPES: { value: ChartData["type"]; label: string }[] = [
  { value: "column", label: "Столбцы" },
  { value: "bar", label: "Полосы" },
  { value: "line", label: "Линия" },
  { value: "area", label: "Область" },
  { value: "pie", label: "Круг" },
  { value: "donut", label: "Кольцо" },
];

const DIAGRAM_VARIANTS: { value: DiagramData["variant"]; label: string }[] = [
  { value: "flow", label: "Поток" },
  { value: "cycle", label: "Цикл" },
  { value: "tree", label: "Дерево" },
];

const COLORS: { value: string; label: string }[] = [
  { value: "text", label: "Основной" },
  { value: "accent", label: "Акцент" },
  { value: "accent2", label: "Второй акцент" },
  { value: "muted", label: "Приглушённый" },
];

/* ── Properties ───────────────────────────────────────────────── */

export function PropertiesPanel({
  style,
  index,
  total,
  overflowIds,
  onRefit,
}: {
  style: Style;
  index: number;
  total: number;
  overflowIds: Set<string>;
  onRefit: () => void;
}) {
  const selection = useEditor((s) => s.selection);
  const gesture = useEditor((s) => s.gesture);
  const els = selectedElements();
  const el = selection.length === 1 ? els[0] : undefined;

  return (
    <div className="flex flex-col gap-5 p-4">
      {overflowIds.size ? (
        <div role="alert" className="rounded-md border border-warn/40 bg-warn-soft p-3 text-sm">
          <p className="font-medium">Текст не помещается</p>
          <p className="mt-0.5 text-xs text-muted">
            Подгонка уменьшит шрифт, сменит плотность или перенесёт материал на новый слайд.
          </p>
          <Button size="sm" className="mt-2" onClick={onRefit}>
            Подогнать слайд
          </Button>
        </div>
      ) : null}

      {!selection.length ? (
        <div className="space-y-2 text-sm text-muted">
          <p>
            Слайд {index + 1} из {total}
          </p>
          <p className="text-xs">
            Выделите элемент на холсте, чтобы изменить его свойства. Двойной щелчок по тексту — правка на
            слайде.
          </p>
        </div>
      ) : null}

      {selection.length > 1 ? (
        <p className="text-sm text-muted">Выбрано элементов: {selection.length}</p>
      ) : null}

      {selection.length ? (
        <div className="flex flex-wrap items-center gap-1">
          <IconButton size="sm" label="На передний план" onClick={() => zOrder("front")}>
            <ChevronsUp />
          </IconButton>
          <IconButton size="sm" label="Вперёд" onClick={() => zOrder("forward")}>
            <ArrowUp />
          </IconButton>
          <IconButton size="sm" label="Назад" onClick={() => zOrder("backward")}>
            <ArrowDown />
          </IconButton>
          <IconButton size="sm" label="На задний план" onClick={() => zOrder("back")}>
            <ChevronsDown />
          </IconButton>
          <span className="mx-1 h-4 w-px bg-line" aria-hidden />
          <IconButton size="sm" label="Дублировать" onClick={duplicateSelection}>
            <Copy />
          </IconButton>
          <IconButton size="sm" label="Удалить" onClick={deleteSelection} className="hover:text-danger">
            <Trash2 />
          </IconButton>
        </div>
      ) : null}

      {el ? <ElementProps el={el} style={style} gesture={gesture} /> : null}
    </div>
  );
}

function ElementProps({
  el,
  style,
  gesture,
}: {
  el: SlideElement;
  style: Style;
  gesture: ReturnType<typeof useEditor.getState>["gesture"];
}) {
  switch (el.kind) {
    case "text":
      return <TextProps el={el} style={style} gesture={gesture} />;
    case "image":
      return (
        <Section title="Изображение">
          <SegmentedControl
            label="Заполнение"
            value={el.fit}
            onValueChange={(v) => setFit(el.id, v)}
            options={[
              { value: "cover", label: "Заполнить" },
              { value: "contain", label: "Вписать" },
            ]}
          />
        </Section>
      );
    case "table":
      return (
        <Section title="Таблица">
          <FontScale el={el} gesture={gesture} />
          <DataGrid
            label="Ячейки таблицы"
            cells={el.rows}
            headerRow={el.header}
            onCells={(rows) => setTableData(el.id, rows, el.header)}
            onToggleHeader={() => setTableData(el.id, el.rows, !el.header)}
          />
        </Section>
      );
    case "chart":
      return (
        <Section title="Диаграмма">
          <Select
            ariaLabel="Тип диаграммы"
            value={el.chart.type}
            onValueChange={(v) => setChartData(el.id, { ...el.chart, type: v as ChartData["type"] })}
            options={CHART_TYPES}
          />
          <DataGrid
            label="Данные диаграммы"
            cells={chartCells(el.chart)}
            headerRow
            firstColWide
            onCells={(cells) => {
              const next = chartFromCells(cells, el.chart);
              if (next) setChartData(el.id, next);
            }}
          />
        </Section>
      );
    case "diagram":
      return <DiagramProps key={el.id} el={el} />;
    case "shape":
      return null;
  }
}

function TextProps({
  el,
  style,
  gesture,
}: {
  el: TextElement;
  style: Style;
  gesture: ReturnType<typeof useEditor.getState>["gesture"];
}) {
  const editor = useActiveText((s) => s.editor);
  useActiveText((s) => s.tick);
  return (
    <>
      {editor ? (
        <Section title="Форматирование">
          <div className="flex flex-wrap gap-1" role="toolbar" aria-label="Форматирование текста">
            <FormatButton
              active={editor.isActive("bold")}
              label="Жирный (Ctrl+B)"
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold />
            </FormatButton>
            <FormatButton
              active={editor.isActive("italic")}
              label="Курсив (Ctrl+I)"
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic />
            </FormatButton>
            <FormatButton
              active={editor.isActive("underline")}
              label="Подчёркивание (Ctrl+U)"
              onClick={() => editor.chain().focus().toggleUnderline().run()}
            >
              <Underline />
            </FormatButton>
            <FormatButton
              active={editor.isActive("bulletList")}
              label="Маркированный список"
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <List />
            </FormatButton>
            <FormatButton
              active={editor.isActive("orderedList")}
              label="Нумерованный список"
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered />
            </FormatButton>
          </div>
          <div className="flex flex-wrap gap-1.5" aria-label="Цвет выделенного текста">
            {COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-label={`Цвет: ${c.label}`}
                onClick={() => editor.chain().focus().setMark("tokenColor", { color: c.value }).run()}
                className="size-6 rounded-full border border-line-strong"
                style={{ background: resolveColor(style, c.value as "text") }}
              />
            ))}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => editor.chain().focus().unsetMark("tokenColor").run()}
            >
              Сбросить цвет
            </Button>
          </div>
        </Section>
      ) : null}
      <Section title="Текст">
        <FontScale el={el} gesture={gesture} />
        <SegmentedControl
          label="Выравнивание"
          value={el.align ?? "left"}
          onValueChange={(v) => setTextProps(el.id, { align: v })}
          options={[
            { value: "left", label: <AlignLeft className="size-4" />, ariaLabel: "По левому краю" },
            { value: "center", label: <AlignCenter className="size-4" />, ariaLabel: "По центру" },
            { value: "right", label: <AlignRight className="size-4" />, ariaLabel: "По правому краю" },
          ]}
        />
        <div className="flex flex-col gap-1.5">
          <Label>Цвет</Label>
          <Select
            ariaLabel="Цвет текста"
            value={el.color ?? "text"}
            onValueChange={(v) =>
              setTextProps(el.id, { color: v === "text" ? undefined : (v as TextElement["color"]) })
            }
            options={COLORS}
          />
        </div>
      </Section>
    </>
  );
}

function FormatButton({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <IconButton size="sm" label={label} active={active} onClick={onClick}>
      {children}
    </IconButton>
  );
}

function FontScale({
  el,
  gesture,
}: {
  el: TextElement | Extract<SlideElement, { kind: "table" | "chart" | "diagram" }>;
  gesture: ReturnType<typeof useEditor.getState>["gesture"];
}) {
  const live = gesture?.[el.id]?.fontScale ?? el.fontScale;
  return (
    <div className="flex flex-col gap-1.5">
      <Label>Размер шрифта</Label>
      <Slider
        label="Размер шрифта"
        min={40}
        max={200}
        step={5}
        value={Math.round(live * 100)}
        formatValue={(v) => `${v}%`}
        onValueChange={(v) => useEditor.getState().setGesture({ [el.id]: { fontScale: v / 100 } })}
        onValueCommit={() => commitGesture("Размер шрифта")}
      />
    </div>
  );
}

function DiagramProps({ el }: { el: Extract<SlideElement, { kind: "diagram" }> }) {
  const [variant, setVariant] = useState<DiagramData["variant"]>(el.diagram.variant);
  const [text, setText] = useState(el.diagram.nodes.map((n) => n.label).join("\n"));
  const apply = () => {
    const labels = text
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (labels.length) setDiagram(el.id, diagramFrom(variant, labels));
  };
  return (
    <Section title="Схема">
      <SegmentedControl
        label="Вариант схемы"
        value={variant}
        onValueChange={(v) => {
          setVariant(v);
          const labels = text
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
          if (labels.length) setDiagram(el.id, diagramFrom(v, labels));
        }}
        options={DIAGRAM_VARIANTS}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`dg-${el.id}`}>Узлы, по одному на строку</Label>
        <Textarea
          id={`dg-${el.id}`}
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={apply}
        />
        <p className="text-xs text-muted">Связи строятся по варианту схемы автоматически.</p>
      </div>
    </Section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section
      className="flex flex-col gap-3 border-t border-line pt-4 first:border-t-0 first:pt-0"
      aria-label={title}
    >
      <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-subtle">{title}</h3>
      {children}
    </section>
  );
}

/* ── Layout and style ─────────────────────────────────────────── */

export function LayoutPanel({
  slide,
  onPick,
}: {
  slide: Slide;
  onPick: (id: Exclude<LayoutId, "freeform">) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5 p-3">
      {(Object.keys(LAYOUT_META) as Exclude<LayoutId, "freeform">[]).map((id) => {
        const meta = LAYOUT_META[id];
        const current = slide.layoutId === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={current}
            onClick={() => onPick(id)}
            className={cn(
              "flex flex-col items-start gap-0.5 rounded-md border p-2.5 text-left transition-colors duration-[var(--dur-1)]",
              current
                ? "border-accent bg-accent-soft"
                : "border-line hover:border-line-strong hover:bg-surface-2",
            )}
          >
            <span className="text-sm font-medium">{meta.name}</span>
            <span className="text-xs text-muted">{meta.description}</span>
          </button>
        );
      })}
    </div>
  );
}

export function StylePanel({ current, onPick }: { current: string; onPick: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5 p-3">
      {listStyles().map((s) => (
        <button
          key={s.id}
          type="button"
          aria-pressed={current === s.id}
          onClick={() => onPick(s.id)}
          className={cn(
            "flex items-center gap-3 rounded-md border p-2.5 text-left transition-colors duration-[var(--dur-1)]",
            current === s.id
              ? "border-accent bg-accent-soft"
              : "border-line hover:border-line-strong hover:bg-surface-2",
          )}
        >
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-sm border border-line text-xs font-semibold"
            style={{
              background: s.palette.bg,
              color: s.palette.accent,
              fontFamily: `"${s.fonts.heading}", serif`,
            }}
          >
            Aa
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-medium">{s.name}</span>
            <span className="block truncate text-xs text-muted">{s.description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
