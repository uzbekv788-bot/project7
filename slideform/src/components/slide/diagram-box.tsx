"use client";

import { memo, useMemo } from "react";
import { DIAGRAM_TEXT_SCALE, diagramGeometry } from "@/core/diagram/geometry";
import type { DiagramElement } from "@/core/model/types";
import { cssFontFamily } from "@/core/styles/resolve";
import type { Style } from "@/core/styles/types";
import { getMeasurer } from "@/core/text/measure";
import { textStyleFor } from "@/core/text/style";

export const DiagramBox = memo(function DiagramBox({ el, style }: { el: DiagramElement; style: Style }) {
  const ts = useMemo(
    () => textStyleFor(style, "label", el.fontScale * DIAGRAM_TEXT_SCALE),
    [style, el.fontScale],
  );
  const g = useMemo(
    () => diagramGeometry(el.diagram, el.frame, ts, getMeasurer(), style.minFontScale),
    [el, style, ts],
  );
  const p = style.palette;
  const filled = style.treatment.card === "filled";
  return (
    <div
      data-el={el.id}
      style={{
        position: "absolute",
        left: el.frame.x,
        top: el.frame.y,
        width: el.frame.w,
        height: el.frame.h,
      }}
    >
      <svg
        width={el.frame.w}
        height={el.frame.h}
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
        aria-hidden
      >
        {g.edges.map((e, i) => (
          <g key={i}>
            <path d={e.d} stroke={p.muted} strokeWidth={3} fill="none" />
            <path d={e.arrow} fill={p.muted} />
          </g>
        ))}
        {g.nodes.map((n, i) => (
          <rect
            key={n.id}
            x={n.x}
            y={n.y}
            width={n.w}
            height={n.h}
            rx={Math.min(style.treatment.radius, n.h / 2)}
            fill={i === 0 ? p.accent : filled ? p.surface : p.bg}
            stroke={i === 0 ? p.accent : filled ? "none" : p.text}
            strokeWidth={2.5}
          />
        ))}
      </svg>
      {g.nodes.map((n, i) => (
        <div
          key={n.id}
          style={{
            position: "absolute",
            left: n.textBox.x,
            top: n.textBox.y,
            width: n.textBox.w,
            height: n.textBox.h,
            fontFamily: cssFontFamily(ts.family),
            fontWeight: ts.weight,
            fontSize: n.text.size,
            color: i === 0 ? p.onAccent : p.text,
          }}
        >
          {n.text.lines.map((l, li) => (
            <div
              key={li}
              style={{
                position: "absolute",
                left: l.x,
                top: l.y,
                height: l.height,
                lineHeight: `${l.height}px`,
                whiteSpace: "pre",
              }}
            >
              {l.runs.map((r) => r.text).join("")}
            </div>
          ))}
        </div>
      ))}
      {g.edges.map((e, i) =>
        e.label ? (
          <div
            key={i}
            style={{
              position: "absolute",
              left: e.label.x,
              top: e.label.y,
              transform: "translate(-50%,-50%)",
              fontFamily: cssFontFamily(style.fonts.body),
              fontSize: ts.size * 0.8,
              color: p.muted,
              whiteSpace: "nowrap",
            }}
          >
            {e.label.text}
          </div>
        ) : null,
      )}
    </div>
  );
});
