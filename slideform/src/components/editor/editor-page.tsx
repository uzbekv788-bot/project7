"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { useStyleFonts } from "@/components/slide/use-fonts";
import { DeckViewer } from "@/app/p/[id]/viewer";
import { overflowingElements } from "@/core/overflow/fit";
import { getStyle } from "@/core/styles/builtin";
import { getMeasurer } from "@/core/text/measure";
import { putImageAsset } from "@/store/assets";
import {
  copySelection,
  deleteSelection,
  duplicateSelection,
  insertImage,
  nudge,
  pasteClipboard,
  reorderSlide,
  selectedElements,
  zOrder,
} from "@/store/commands";
import { useEditor, selectSlide } from "@/store/editor";
import { getDeck, saveDeck } from "@/store/projects-repo";
import { EditCanvas } from "./canvas";
import { LayoutPanel, notify, PropertiesPanel, StylePanel } from "./panel";
import { EditorTopbar } from "./topbar";
import { Thumbnails } from "./thumbnails";
import { AiPanel } from "./ai-panel";

const AUTOSAVE_MS = 800;

function useIsDesktop(): boolean | undefined {
  const [v, setV] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const f = () => setV(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return v;
}

function useAreaSize(): [(node: HTMLDivElement | null) => void, { w: number; h: number }] {
  // Callback ref: the node appears only after the deck has loaded, so observe when it mounts.
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (!node) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(node);
    return () => ro.disconnect();
  }, [node]);
  return [setNode, size];
}

/** Writes the current deck to IndexedDB; a change made during the write stays dirty and is saved again. */
async function flushSave() {
  const s = useEditor.getState();
  const deck = s.deck;
  if (!deck || s.saveState === "saved") return;
  s.setSaveState("saving");
  try {
    await saveDeck(deck);
    const now = useEditor.getState();
    now.setSaveState(now.deck === deck ? "saved" : "dirty");
  } catch {
    useEditor.getState().setSaveState("error");
  }
}

export function EditorPage({ id }: { id: string }) {
  const isDesktop = useIsDesktop();
  if (isDesktop === undefined) return <Skeleton className="fixed inset-0" />;
  if (!isDesktop) return <DeckViewer id={id} />;
  return <Editor id={id} />;
}

function Editor({ id }: { id: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "missing">("loading");
  const deck = useEditor((s) => s.deck);
  const slide = useEditor(selectSlide);
  const selection = useEditor((s) => s.selection);
  const zoom = useEditor((s) => s.zoom);
  const fileRef = useRef<HTMLInputElement>(null);
  const [areaRef, area] = useAreaSize();

  const style = getStyle(deck?.styleId ?? "editorial");
  const fontsReady = useStyleFonts(style);

  // Load the deck and autosave it.
  useEffect(() => {
    let alive = true;
    getDeck(id).then((d) => {
      if (!alive) return;
      if (d) {
        useEditor.getState().load(d);
        setStatus("ready");
      } else setStatus("missing");
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsub = useEditor.subscribe((s, p) => {
      if (s.deck === p.deck) return;
      clearTimeout(timer);
      timer = setTimeout(() => void flushSave(), AUTOSAVE_MS);
    });
    const onHide = () => void flushSave();
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      alive = false;
      clearTimeout(timer);
      unsub();
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
      void flushSave();
      useEditor.getState().reset();
    };
  }, [id]);

  // Keyboard shortcuts and pasted images.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => onKeyDown(e);
    const onPaste = (e: ClipboardEvent) => {
      if (isTextTarget(e.target)) return;
      const img = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith("image/"));
      if (img) {
        e.preventDefault();
        void importImage(img);
      } else if (useEditor.getState().clipboard.length) {
        e.preventDefault();
        pasteClipboard();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("paste", onPaste);
    };
  }, []);

  // Overflow detection needs the real font metrics.
  const overflowIds = useMemo(() => {
    if (!slide || !fontsReady) return new Set<string>();
    return new Set(overflowingElements(slide.elements, style, getMeasurer()).map((e) => e.id));
  }, [slide, style, fontsReady]);

  const index = deck && slide ? deck.slides.indexOf(slide) : 0;
  const fit = Math.max(200, Math.min(area.w - 64, (area.h - 64) * (16 / 9)));
  const width = Math.round(fit * zoom);
  const [tab, setTab] = useState("props");

  if (status === "missing") return <p className="p-8 text-muted">Презентация не найдена.</p>;
  if (status === "loading" || !deck || !slide) return <Skeleton className="fixed inset-0" />;

  return (
    <div className="flex h-[100dvh] flex-col bg-bg text-fg">
      <EditorTopbar onImagePick={() => fileRef.current?.click()} />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Выбрать изображение"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void importImage(f);
        }}
      />
      <div className="flex min-h-0 flex-1">
        <aside className="w-[196px] shrink-0 border-r border-line bg-surface">
          <Thumbnails deck={deck} activeId={slide.id} />
        </aside>

        <main
          ref={areaRef}
          className="relative min-w-0 flex-1 overflow-auto"
          style={{ background: "color-mix(in oklab, var(--bg) 92%, var(--line))" }}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) useEditor.getState().select([]);
          }}
        >
          {width > 0 ? (
            <div className="flex min-h-full min-w-full items-center justify-center p-8">
              <EditCanvas
                key={slide.id}
                slide={slide}
                style={style}
                width={width}
                overflowIds={overflowIds}
                onFile={(f) => void importImage(f)}
              />
            </div>
          ) : null}
        </main>

        <aside className="flex w-[320px] shrink-0 flex-col border-l border-line bg-surface">
          <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
            <TabsList className="px-3 pt-2">
              <TabsTrigger value="props">Свойства</TabsTrigger>
              <TabsTrigger value="layout">Макет</TabsTrigger>
              <TabsTrigger value="style">Стиль</TabsTrigger>
              <TabsTrigger value="ai">AI</TabsTrigger>
            </TabsList>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <TabsContent value="props" className="outline-none">
                <PropertiesPanel
                  style={style}
                  index={index}
                  total={deck.slides.length}
                  overflowIds={overflowIds}
                  onRefit={() => void useEditor.getState().refitSlide(slide.id).then(notify)}
                />
              </TabsContent>
              <TabsContent value="layout" className="outline-none">
                <LayoutPanel
                  slide={slide}
                  onPick={(layout) => void useEditor.getState().setLayout(slide.id, layout).then(notify)}
                />
              </TabsContent>
              <TabsContent value="ai" className="outline-none">
                <AiPanel />
              </TabsContent>
              <TabsContent value="style" className="outline-none">
                <StylePanel
                  current={deck.styleId}
                  onPick={(s) => void useEditor.getState().setDeckStyle(s)}
                />
                <p className="px-4 pb-4 text-xs text-muted">
                  Смена стиля пересчитывает все слайды; ручные правки сохраняются.
                </p>
              </TabsContent>
            </div>
          </Tabs>
        </aside>
      </div>
      <span className="sr-only" aria-live="polite">
        {selection.length ? `Выбрано: ${selection.length}` : ""}
      </span>
    </div>
  );
}

function isTextTarget(t: EventTarget | null): boolean {
  return (
    t instanceof HTMLElement && !!t.closest("input, textarea, select, [contenteditable='true'], .ProseMirror")
  );
}

async function importImage(file: File) {
  if (!file.type.startsWith("image/")) return;
  try {
    const { src, w, h } = await putImageAsset(file);
    insertImage(src, w, h);
  } catch {
    notify(["overflow"]);
  }
}

function onKeyDown(e: KeyboardEvent) {
  if (isTextTarget(e.target)) return;
  const s = useEditor.getState();
  if (s.editingId || !s.deck) return;
  const mod = e.metaKey || e.ctrlKey;
  const key = e.key.toLowerCase();

  // Keyboard reordering of slides: Alt+↑/↓ on a focused thumbnail.
  const thumb = (e.target as HTMLElement).closest<HTMLElement>("[data-thumb]")?.dataset.thumb;
  if (thumb && e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
    e.preventDefault();
    const from = s.deck.slides.findIndex((x) => x.id === thumb);
    const to = from + (e.key === "ArrowUp" ? -1 : 1);
    if (from >= 0 && to >= 0 && to < s.deck.slides.length) reorderSlide(from, to);
    return;
  }

  if (mod) {
    if (key === "z" && !e.shiftKey) return void (e.preventDefault(), s.undo());
    if ((key === "z" && e.shiftKey) || key === "y") return void (e.preventDefault(), s.redo());
    if (key === "d") return void (e.preventDefault(), duplicateSelection());
    if (key === "c") return void copySelection();
    if (key === "s") return void (e.preventDefault(), void flushSave());
    if (key === "]") return void (e.preventDefault(), zOrder(e.shiftKey ? "front" : "forward"));
    if (key === "[") return void (e.preventDefault(), zOrder(e.shiftKey ? "back" : "backward"));
    return;
  }
  if (e.key === "Delete" || e.key === "Backspace") {
    if (s.selection.length) {
      e.preventDefault();
      deleteSelection();
    }
    return;
  }
  if (e.key === "Escape") return void s.select([]);
  if (e.key === "Enter" && s.selection.length === 1) {
    const el = selectedElements()[0];
    if (el?.kind === "text") {
      e.preventDefault();
      s.setEditing(el.id);
    }
    return;
  }
  if (e.key === "PageDown" || e.key === "PageUp") {
    const slides = s.deck.slides;
    const i = slides.findIndex((x) => x.id === s.slideId);
    const next = slides[Math.min(slides.length - 1, Math.max(0, i + (e.key === "PageDown" ? 1 : -1)))];
    if (next) {
      e.preventDefault();
      s.setSlide(next.id);
    }
    return;
  }
  const step = e.shiftKey ? 40 : 4;
  const arrows: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  };
  if (arrows[e.key] && s.selection.length) {
    e.preventDefault();
    nudge(...arrows[e.key]);
  }
}
