"use client";

import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import { SLIDE_H, SLIDE_W, type ShapeElement, type Slide, type SlideElement } from "@/core/model/types";
import { resolveColor } from "@/core/styles/resolve";
import type { Style } from "@/core/styles/types";
import { cn } from "@/lib/cn";
import { ChartBox } from "./chart-box";
import { DiagramBox } from "./diagram-box";
import { ImageBox } from "./image-box";
import { TableBox } from "./table-box";
import { TextBox } from "./text-box";
import { useStyleFonts } from "./use-fonts";

function ShapeBox({ el, style }: { el: ShapeElement; style: Style }) {
  const css: CSSProperties = {
    position: "absolute",
    left: el.frame.x,
    top: el.frame.y,
    width: el.frame.w,
    height: el.frame.h,
    background: el.fill ? resolveColor(style, el.fill) : undefined,
    border: el.stroke ? `${el.strokeWidth ?? 2}px solid ${resolveColor(style, el.stroke)}` : undefined,
    borderRadius: el.shape === "ellipse" ? "50%" : (el.radius ?? 0),
    boxSizing: "border-box",
  };
  return <div data-el={el.id} aria-hidden={el.decor || undefined} style={css} />;
}

export function ElementView({
  el,
  style,
  interactive,
  debug,
  locale,
}: {
  el: SlideElement;
  style: Style;
  interactive?: boolean;
  debug?: boolean;
  locale?: string;
}) {
  switch (el.kind) {
    case "text":
      return <TextBox el={el} style={style} debug={debug} />;
    case "image":
      return <ImageBox el={el} style={style} />;
    case "table":
      return <TableBox el={el} style={style} />;
    case "chart":
      return <ChartBox el={el} style={style} interactive={interactive} locale={locale} />;
    case "diagram":
      return <DiagramBox el={el} style={style} />;
    case "shape":
      return <ShapeBox el={el} style={style} />;
  }
}

/** The slide at its logical 1920×1080 size. Scale it with a transform. */
export const SlideCanvas = memo(function SlideCanvas({
  slide,
  style,
  interactive,
  debug,
  locale,
}: {
  slide: Slide;
  style: Style;
  interactive?: boolean;
  debug?: boolean;
  locale?: string;
}) {
  return (
    <div
      className="slide-canvas"
      style={{
        position: "relative",
        width: SLIDE_W,
        height: SLIDE_H,
        background: slide.background ? resolveColor(style, slide.background) : style.palette.bg,
        overflow: "hidden",
        color: style.palette.text,
        textRendering: "geometricPrecision",
      }}
    >
      {slide.elements.map((el) => (
        <ElementView
          key={el.id}
          el={el}
          style={style}
          interactive={interactive}
          debug={debug}
          locale={locale}
        />
      ))}
    </div>
  );
});

/** Responsive slide: fills its container width and keeps 16:9. Waits for fonts before measuring. */
export function SlideView({
  slide,
  style,
  className,
  interactive,
  debug,
  locale,
  rounded = true,
}: {
  slide: Slide;
  style: Style;
  className?: string;
  interactive?: boolean;
  debug?: boolean;
  locale?: string;
  rounded?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const ready = useStyleFonts(style);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);
  const scale = width / SLIDE_W;
  return (
    <div
      ref={ref}
      className={cn("relative w-full overflow-hidden", rounded && "rounded-[6px]", className)}
      style={{ aspectRatio: `${SLIDE_W} / ${SLIDE_H}`, background: style.palette.bg }}
    >
      {ready && width > 0 ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            transform: `scale(${scale})`,
            transformOrigin: "0 0",
          }}
        >
          <SlideCanvas slide={slide} style={style} interactive={interactive} debug={debug} locale={locale} />
        </div>
      ) : null}
    </div>
  );
}
