"use client";

import { useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { ElementView } from "@/components/slide/slide-view";
import {
  ContextMenuContent,
  ContextMenu,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui";
import { snapMove, snapResize, resizeBox, boxOf, type Box, type Guide, type Handle } from "@/core/edit/snap";
import {
  SLIDE_H,
  SLIDE_W,
  type Frame,
  type Slide,
  type SlideElement,
  type TextElement,
} from "@/core/model/types";
import type { Style } from "@/core/styles/types";
import { useStyleFonts } from "@/components/slide/use-fonts";
import { useEditor } from "@/store/editor";
import {
  commitGesture,
  copySelection,
  deleteSelection,
  duplicateSelection,
  pasteClipboard,
  zOrder,
} from "@/store/commands";
import { InlineText } from "./inline-text";
import { updateElement } from "@/core/edit/ops";
import { resolveColor } from "@/core/styles/resolve";
import type { Paragraph } from "@/core/model/types";

const HANDLES: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const HANDLE_POS: Record<Handle, { x: number; y: number; cursor: string }> = {
  nw: { x: 0, y: 0, cursor: "nwse-resize" },
  n: { x: 0.5, y: 0, cursor: "ns-resize" },
  ne: { x: 1, y: 0, cursor: "nesw-resize" },
  e: { x: 1, y: 0.5, cursor: "ew-resize" },
  se: { x: 1, y: 1, cursor: "nwse-resize" },
  s: { x: 0.5, y: 1, cursor: "ns-resize" },
  sw: { x: 0, y: 1, cursor: "nesw-resize" },
  w: { x: 0, y: 0.5, cursor: "ew-resize" },
};

type Drag = {
  kind: "move" | "resize" | "marquee";
  handle?: Handle;
  sx: number;
  sy: number;
  starts: Record<string, Frame>;
  union: Box;
  moved: boolean;
  pointerId: number;
  /** Marquee: anchor point and current rectangle (logical units). */
  anchor?: { x: number; y: number };
  rect?: Box;
};

export function EditCanvas({
  slide,
  style,
  width,
  overflowIds,
  onFile,
}: {
  slide: Slide;
  style: Style;
  width: number;
  overflowIds: Set<string>;
  onFile: (file: File) => void;
}) {
  const ready = useStyleFonts(style);
  const scale = width / SLIDE_W;
  const rootRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [marquee, setMarquee] = useState<Box | null>(null);

  const selection = useEditor((s) => s.selection);
  const gesture = useEditor((s) => s.gesture);
  const editingId = useEditor((s) => s.editingId);
  const clipboard = useEditor((s) => s.clipboard.length);

  const byId = new Map(slide.elements.map((e) => [e.id, e]));
  const selected = selection.map((id) => byId.get(id)).filter((e): e is SlideElement => !!e && !e.decor);
  const display = (el: SlideElement): SlideElement => {
    const g = gesture?.[el.id];
    if (!g) return el;
    const out = { ...el, frame: g.frame ?? el.frame } as SlideElement;
    if (g.fontScale !== undefined && "fontScale" in out)
      (out as { fontScale: number }).fontScale = g.fontScale;
    return out;
  };
  const others = () =>
    slide.elements.filter((e) => !e.decor && !selection.includes(e.id)).map((e) => boxOf(e.frame));
  const size = { w: SLIDE_W, h: SLIDE_H };

  function logicalPoint(e: { clientX: number; clientY: number }) {
    const r = rootRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }

  function onPointerDown(e: RPointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !ready) return;
    const target = e.target as HTMLElement;
    const store = useEditor.getState();
    const handle = target.closest<HTMLElement>("[data-handle]")?.dataset.handle as Handle | undefined;
    const node = target.closest<HTMLElement>("[data-el]");
    const id = node?.dataset.el;
    const el = id ? byId.get(id) : undefined;
    let kind: Drag["kind"];
    if (handle && selected.length === 1) {
      kind = "resize";
    } else if (el && !el.decor) {
      if (editingId === el.id) return;
      if (e.shiftKey) {
        store.toggleSelect(el.id);
        return;
      }
      if (!store.selection.includes(el.id)) store.select([el.id]);
      kind = "move";
    } else {
      if (!e.shiftKey) store.select([]);
      kind = "marquee";
    }
    const current = useEditor
      .getState()
      .selection.map((sid) => byId.get(sid))
      .filter((x): x is SlideElement => !!x && !x.decor);
    const starts = Object.fromEntries(current.map((x) => [x.id, { ...x.frame }]));
    const boxes = current.map((x) => boxOf(x.frame));
    const union: Box = boxes.length
      ? {
          x: Math.min(...boxes.map((b) => b.x)),
          y: Math.min(...boxes.map((b) => b.y)),
          w: 0,
          h: 0,
        }
      : { x: 0, y: 0, w: 0, h: 0 };
    if (boxes.length) {
      union.w = Math.max(...boxes.map((b) => b.x + b.w)) - union.x;
      union.h = Math.max(...boxes.map((b) => b.y + b.h)) - union.y;
    }
    drag.current = {
      kind,
      handle,
      sx: e.clientX,
      sy: e.clientY,
      starts,
      union,
      moved: false,
      pointerId: e.pointerId,
    };
    if (kind === "marquee") {
      const p = logicalPoint(e);
      drag.current.anchor = p;
      drag.current.rect = { x: p.x, y: p.y, w: 0, h: 0 };
      setMarquee(drag.current.rect);
    }
  }

  function onPointerMove(e: RPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.sx) / scale;
    const dy = (e.clientY - d.sy) / scale;
    if (!d.moved && Math.hypot(dx, dy) * scale < 3) return;
    if (!d.moved) {
      // Capture only once a real drag starts, so that clicks and double-clicks keep their targets.
      try {
        rootRef.current!.setPointerCapture(d.pointerId);
      } catch {
        /* ignore */
      }
    }
    d.moved = true;
    const store = useEditor.getState();
    if (d.kind === "move") {
      let mx = dx;
      let my = dy;
      if (e.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) my = 0;
        else mx = 0;
      }
      const u = d.union;
      const moved = { x: u.x + mx, y: u.y + my, w: u.w, h: u.h };
      const snap = e.altKey ? { box: moved, guides: [] as Guide[] } : snapMove(moved, others(), size);
      const sx = snap.box.x - u.x;
      const sy = snap.box.y - u.y;
      const g: NonNullable<typeof gesture> = {};
      for (const [id, f] of Object.entries(d.starts)) g[id] = { frame: { ...f, x: f.x + sx, y: f.y + sy } };
      store.setGesture(g);
      setGuides(snap.guides);
    } else if (d.kind === "resize" && d.handle) {
      const el = selected[0];
      const start = d.starts[el.id];
      const box = resizeBox(boxOf(start), d.handle, dx, dy, {
        keepRatio: e.shiftKey,
        fromCenter: e.altKey,
      });
      const snap =
        e.shiftKey || e.altKey ? { box, guides: [] as Guide[] } : snapResize(box, d.handle, others(), size);
      store.setGesture({ [el.id]: { frame: { ...start, ...snap.box } } });
      setGuides(snap.guides);
    } else if (d.kind === "marquee" && d.anchor) {
      const p = logicalPoint(e);
      const a = d.anchor;
      d.rect = {
        x: Math.min(a.x, p.x),
        y: Math.min(a.y, p.y),
        w: Math.abs(p.x - a.x),
        h: Math.abs(p.y - a.y),
      };
      setMarquee(d.rect);
    }
  }

  function onPointerUp(e: RPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    drag.current = null;
    setGuides([]);
    if (!d) return;
    if (rootRef.current?.hasPointerCapture(e.pointerId)) rootRef.current.releasePointerCapture(e.pointerId);
    if (d.kind === "marquee") {
      const r = d.rect;
      setMarquee(null);
      if (!r || (r.w < 2 && r.h < 2)) return;
      const hit = slide.elements
        .filter(
          (el) =>
            !el.decor &&
            el.frame.x < r.x + r.w &&
            el.frame.x + el.frame.w > r.x &&
            el.frame.y < r.y + r.h &&
            el.frame.y + el.frame.h > r.y,
        )
        .map((el) => el.id);
      const store = useEditor.getState();
      store.select(e.shiftKey ? [...new Set([...store.selection, ...hit])] : hit);
      return;
    }
    if (d.moved) commitGesture(d.kind === "move" ? "Перемещение" : "Изменение размера");
    else useEditor.getState().setGesture(null);
  }

  function onDoubleClick(e: React.MouseEvent<HTMLDivElement>) {
    const id = (e.target as HTMLElement).closest<HTMLElement>("[data-el]")?.dataset.el;
    const el = id ? byId.get(id) : undefined;
    if (el?.kind === "text" && !el.decor) useEditor.getState().setEditing(el.id);
  }

  function commitText(id: string, paragraphs: Paragraph[]) {
    useEditor.getState().apply("Редактирование текста", (d) =>
      updateElement(d, slide.id, id, (el) => {
        if (el.kind === "text") (el as unknown as TextElement).paragraphs = paragraphs;
      }),
    );
  }

  const single = selected.length === 1 ? display(selected[0]) : null;
  const sel = selected.map(display);

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          style={{ position: "relative", width: SLIDE_W * scale, height: SLIDE_H * scale }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = Array.from(e.dataTransfer.files).find((x) => x.type.startsWith("image/"));
            if (f) onFile(f);
          }}
        >
          <div
            ref={rootRef}
            data-canvas
            data-slide={slide.id}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onDoubleClick={onDoubleClick}
            className="absolute left-0 top-0 select-none touch-none"
            style={{
              width: SLIDE_W,
              height: SLIDE_H,
              transform: `scale(${scale})`,
              transformOrigin: "0 0",
              background: slide.background ? resolveColor(style, slide.background) : style.palette.bg,
              color: style.palette.text,
              overflow: "hidden",
              boxShadow: "0 0 0 1px var(--line)",
              textRendering: "geometricPrecision",
            }}
          >
            {ready
              ? slide.elements.map((el) =>
                  el.kind === "text" && el.id === editingId && !el.decor ? (
                    <InlineText
                      key={el.id}
                      el={display(el) as TextElement}
                      style={style}
                      onCommit={(ps) => commitText(el.id, ps)}
                      onExit={() => useEditor.getState().setEditing(null)}
                    />
                  ) : (
                    <ElementView key={el.id} el={display(el)} style={style} />
                  ),
                )
              : null}

            {/* Overlay: selection, handles, guides, overflow markers (logical units, stroke scaled back) */}
            {ready && !editingId ? (
              <div className="pointer-events-none absolute inset-0" aria-hidden>
                {slide.elements
                  .filter((el) => overflowIds.has(el.id))
                  .map((el) => (
                    <div
                      key={`of-${el.id}`}
                      data-overflow-marker={el.id}
                      className="absolute border-2 border-dashed border-danger"
                      style={{ ...frameCss(el.frame), outlineOffset: 0 }}
                    />
                  ))}
                {sel.map((el) => (
                  <div
                    key={`sel-${el.id}`}
                    data-selected={el.id}
                    className="absolute"
                    style={{
                      ...frameCss(el.frame),
                      outline: `${1.5 / scale}px solid var(--accent)`,
                      outlineOffset: 0,
                    }}
                  />
                ))}
                {guides.map((g, i) =>
                  g.axis === "x" ? (
                    <div
                      key={`g${i}`}
                      className="absolute bg-accent"
                      style={{ left: g.pos, top: g.from, width: 1 / scale, height: g.to - g.from }}
                    />
                  ) : (
                    <div
                      key={`g${i}`}
                      className="absolute bg-accent"
                      style={{ top: g.pos, left: g.from, height: 1 / scale, width: g.to - g.from }}
                    />
                  ),
                )}
                {marquee && marquee.w + marquee.h > 0 ? (
                  <div
                    className="absolute border border-accent bg-accent/10"
                    style={{ ...frameCss(marquee), borderWidth: 1 / scale }}
                  />
                ) : null}
              </div>
            ) : null}

            {ready && !editingId && single ? (
              <div className="pointer-events-none absolute inset-0" aria-hidden>
                {HANDLES.map((h) => {
                  const p = HANDLE_POS[h];
                  const hs = 9 / scale;
                  return (
                    <div
                      key={h}
                      data-handle={h}
                      role="presentation"
                      className="pointer-events-auto absolute rounded-[2px] border-accent bg-surface"
                      style={{
                        left: single.frame.x + single.frame.w * p.x - hs / 2,
                        top: single.frame.y + single.frame.h * p.y - hs / 2,
                        width: hs,
                        height: hs,
                        borderWidth: 1.5 / scale,
                        borderStyle: "solid",
                        cursor: p.cursor,
                      }}
                    />
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem disabled={!selection.length} onSelect={copySelection} shortcut={["⌘", "C"]}>
          Копировать
        </ContextMenuItem>
        <ContextMenuItem disabled={!clipboard} onSelect={pasteClipboard} shortcut={["⌘", "V"]}>
          Вставить
        </ContextMenuItem>
        <ContextMenuItem disabled={!selection.length} onSelect={duplicateSelection} shortcut={["⌘", "D"]}>
          Дублировать
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem disabled={!selection.length} onSelect={() => zOrder("forward")}>
          Переместить вперёд
        </ContextMenuItem>
        <ContextMenuItem disabled={!selection.length} onSelect={() => zOrder("backward")}>
          Переместить назад
        </ContextMenuItem>
        <ContextMenuItem disabled={!selection.length} onSelect={() => zOrder("front")}>
          На передний план
        </ContextMenuItem>
        <ContextMenuItem disabled={!selection.length} onSelect={() => zOrder("back")}>
          На задний план
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem danger disabled={!selection.length} onSelect={deleteSelection} shortcut={["Del"]}>
          Удалить
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

function frameCss(f: Frame | Box) {
  return { left: f.x, top: f.y, width: f.w, height: f.h };
}
