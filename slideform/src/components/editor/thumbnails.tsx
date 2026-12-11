"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus } from "lucide-react";
import { SlideView } from "@/components/slide/slide-view";
import { Button, IconButton, Menu, MenuContent, MenuItem, MenuTrigger, MenuLabel } from "@/components/ui";
import { LAYOUT_META } from "@/core/layout/layouts";
import type { Deck, LayoutId } from "@/core/model/types";
import { getStyle } from "@/core/styles/builtin";
import { cn } from "@/lib/cn";
import { addSlide, deleteSlide, duplicateSlide, reorderSlide } from "@/store/commands";
import { useEditor } from "@/store/editor";
import { MoreHorizontal } from "lucide-react";

export function Thumbnails({ deck, activeId }: { deck: Deck; activeId: string | null }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const style = getStyle(deck.styleId);

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = deck.slides.findIndex((s) => s.id === e.active.id);
    const to = deck.slides.findIndex((s) => s.id === e.over!.id);
    if (from >= 0 && to >= 0) reorderSlide(from, to);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3" role="list" aria-label="Слайды">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={deck.slides.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <div className="flex flex-col gap-3">
              {deck.slides.map((s, i) => (
                <Thumb
                  key={s.id}
                  id={s.id}
                  index={i}
                  active={s.id === activeId}
                  canDelete={deck.slides.length > 1}
                  style={style}
                  slide={s}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
        <div className="mt-3">
          <AddSlideMenu />
        </div>
      </div>
    </div>
  );
}

function Thumb({
  id,
  index,
  active,
  canDelete,
  slide,
  style,
}: {
  id: string;
  index: number;
  active: boolean;
  canDelete: boolean;
  slide: Deck["slides"][number];
  style: ReturnType<typeof getStyle>;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      role="listitem"
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("group relative", isDragging && "z-10 opacity-80")}
    >
      <div className="flex items-center gap-2">
        <span className="tnum w-4 shrink-0 text-right text-[11px] text-subtle" aria-hidden>
          {index + 1}
        </span>
        <button
          type="button"
          aria-current={active ? "true" : undefined}
          aria-label={`Слайд ${index + 1}`}
          data-thumb={id}
          onClick={() => useEditor.getState().setSlide(id)}
          {...attributes}
          {...listeners}
          className={cn(
            "relative min-w-0 flex-1 cursor-grab rounded-[6px] p-[2px] transition-shadow duration-[var(--dur-1)] active:cursor-grabbing focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]",
            active ? "bg-accent shadow-slide" : "bg-transparent hover:bg-surface-3",
          )}
        >
          <SlideView slide={slide} style={style} className="pointer-events-none" />
        </button>
      </div>
      <div className="absolute right-0.5 top-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <Menu>
          <MenuTrigger asChild>
            <IconButton
              size="sm"
              label={`Действия со слайдом ${index + 1}`}
              className="bg-surface/90 shadow-sm"
            >
              <MoreHorizontal />
            </IconButton>
          </MenuTrigger>
          <MenuContent align="start">
            <MenuItem onSelect={() => duplicateSlide(id)}>Дублировать</MenuItem>
            <MenuItem danger disabled={!canDelete} onSelect={() => deleteSlide(id)}>
              Удалить
            </MenuItem>
          </MenuContent>
        </Menu>
      </div>
    </div>
  );
}

function AddSlideMenu() {
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="outline" size="sm" className="w-full" leftIcon={<Plus />}>
          Слайд
        </Button>
      </MenuTrigger>
      <MenuContent align="start" className="max-h-[70vh] overflow-y-auto">
        <MenuLabel>Новый слайд после текущего</MenuLabel>
        {(Object.keys(LAYOUT_META) as Exclude<LayoutId, "freeform">[]).map((id) => (
          <MenuItem key={id} onSelect={() => addSlide(id)}>
            {LAYOUT_META[id].name}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}
