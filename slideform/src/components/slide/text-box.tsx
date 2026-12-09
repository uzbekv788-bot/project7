"use client";

import { memo, useMemo } from "react";
import type { TextElement } from "@/core/model/types";
import { cssFontFamily, resolveColor } from "@/core/styles/resolve";
import type { Style } from "@/core/styles/types";
import { layoutText, type TextLayout } from "@/core/text/layout";
import { getMeasurer } from "@/core/text/measure";
import { elementTextStyle } from "@/core/text/style";

export function useTextLayout(el: TextElement, style: Style): TextLayout {
  return useMemo(
    () =>
      layoutText(getMeasurer(), el.paragraphs, elementTextStyle(style, el), el.frame, el.align, el.vAlign),
    [el, style],
  );
}

/** Renders text using the engine's line breaks so that screen, PDF and PPTX agree. */
export const TextBox = memo(function TextBox({
  el,
  style,
  debug,
}: {
  el: TextElement;
  style: Style;
  debug?: boolean;
}) {
  const layout = useTextLayout(el, style);
  const ts = elementTextStyle(style, el);
  const color = resolveColor(style, el.color, style.roles[el.role].color);
  const markerColor = el.color ? color : resolveColor(style, "accent");
  return (
    <div
      data-el={el.id}
      data-role={el.role}
      data-overflow={layout.overflow || undefined}
      style={{
        position: "absolute",
        left: el.frame.x,
        top: el.frame.y,
        width: el.frame.w,
        height: el.frame.h,
        color,
        fontFamily: cssFontFamily(ts.family),
        fontWeight: ts.weight,
        fontStyle: ts.italic ? "italic" : "normal",
        fontSize: ts.size,
        letterSpacing: ts.tracking ? `${ts.tracking}px` : undefined,
        fontKerning: "normal",
        outline: debug ? `1px dashed ${layout.overflow ? "#e5484d" : "rgba(43,80,230,.35)"}` : undefined,
      }}
    >
      {layout.lines.map((line, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: line.x,
            top: line.y,
            height: line.height,
            lineHeight: `${line.height}px`,
            whiteSpace: "pre",
          }}
        >
          {line.marker ? (
            <span
              aria-hidden
              style={{
                position: "absolute",
                left: (line.markerX ?? 0) - line.x,
                color: markerColor,
                fontWeight: ts.weight,
              }}
            >
              {line.marker}
            </span>
          ) : null}
          {line.runs.map((r, j) => (
            <span
              key={j}
              style={{
                fontWeight: r.bold ? ts.boldWeight : undefined,
                fontStyle: r.italic ? "italic" : undefined,
                textDecoration: r.underline ? "underline" : undefined,
                textUnderlineOffset: r.underline ? "0.12em" : undefined,
                color: r.color ? resolveColor(style, r.color) : undefined,
              }}
            >
              {r.text}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
});
