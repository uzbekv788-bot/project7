"use client";

import { memo, useMemo, useState } from "react";
import { chartGeometry, type ChartDatum, type ChartTheme, type Prim } from "@/core/charts/geometry";
import type { ChartElement } from "@/core/model/types";
import { cssFontFamily } from "@/core/styles/resolve";
import type { Style } from "@/core/styles/types";
import { getMeasurer } from "@/core/text/measure";

export function chartTheme(style: Style, scale: number, locale: string): ChartTheme {
  const p = style.palette;
  return {
    colors: p.chart,
    text: p.text,
    muted: p.muted,
    grid: p.line,
    bg: p.bg,
    family: style.fonts.body,
    numberFamily: style.id === "data" ? style.fonts.mono : style.fonts.body,
    size: style.roles.body.size * 0.74 * scale,
    locale,
  };
}

function PrimNode({
  p,
  onHover,
}: {
  p: Prim;
  onHover?: (d: ChartDatum | null, x: number, y: number) => void;
}) {
  const hover = "datum" in p && p.datum && onHover;
  const handlers = hover
    ? {
        onPointerEnter: (e: React.PointerEvent) =>
          onHover!(p.datum!, e.nativeEvent.offsetX, e.nativeEvent.offsetY),
        onPointerLeave: () => onHover!(null, 0, 0),
        style: { cursor: "default" },
      }
    : {};
  switch (p.t) {
    case "rect":
      return <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={p.r} fill={p.fill} {...handlers} />;
    case "line":
      return (
        <line
          x1={p.x1}
          y1={p.y1}
          x2={p.x2}
          y2={p.y2}
          stroke={p.stroke}
          strokeWidth={p.width}
          strokeDasharray={p.dash?.join(" ")}
        />
      );
    case "path":
      return (
        <path
          d={p.d}
          fill={p.fill ?? "none"}
          fillOpacity={p.fillOpacity}
          stroke={p.stroke}
          strokeWidth={p.width}
          strokeLinejoin="round"
          strokeLinecap="round"
          {...handlers}
        />
      );
    case "circle":
      return (
        <circle
          cx={p.cx}
          cy={p.cy}
          r={p.r}
          fill={p.fill}
          stroke={p.stroke}
          strokeWidth={p.width}
          {...handlers}
        />
      );
    case "text":
      return (
        <text
          x={p.x}
          y={p.y}
          fontSize={p.size}
          fontWeight={p.weight}
          fill={p.fill}
          textAnchor={p.anchor}
          dominantBaseline="central"
          fontFamily={cssFontFamily(p.family)}
        >
          {p.text}
        </text>
      );
  }
}

export const ChartBox = memo(function ChartBox({
  el,
  style,
  locale = "ru-RU",
  interactive,
}: {
  el: ChartElement;
  style: Style;
  locale?: string;
  interactive?: boolean;
}) {
  const prims = useMemo(
    () => chartGeometry(el.chart, el.frame, chartTheme(style, el.fontScale, locale), getMeasurer()),
    [el, style, locale],
  );
  const [tip, setTip] = useState<{ d: ChartDatum; x: number; y: number } | null>(null);
  const onHover = interactive
    ? (d: ChartDatum | null, x: number, y: number) => setTip(d ? { d, x, y } : null)
    : undefined;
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
        viewBox={`0 0 ${el.frame.w} ${el.frame.h}`}
        overflow="visible"
        role="img"
        aria-label={el.chart.series.map((s) => s.name).join(", ") || "Диаграмма"}
      >
        {prims.map((p, i) => (
          <PrimNode key={i} p={p} onHover={onHover} />
        ))}
      </svg>
      {tip ? (
        <div
          style={{
            position: "absolute",
            left: tip.x + 16,
            top: tip.y - 16,
            transform: "translateY(-100%)",
            background: style.palette.text,
            color: style.palette.bg,
            padding: "10px 16px",
            borderRadius: 8,
            fontFamily: cssFontFamily(style.fonts.body),
            fontSize: 24,
            lineHeight: "32px",
            whiteSpace: "nowrap",
            pointerEvents: "none",
          }}
        >
          <span style={{ opacity: 0.7 }}>
            {tip.d.category}
            {tip.d.series ? ` · ${tip.d.series}` : ""}
          </span>
          <br />
          <strong>{tip.d.formatted}</strong>
        </div>
      ) : null}
    </div>
  );
});
