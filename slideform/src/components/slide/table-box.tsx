"use client";

import { memo, useMemo } from "react";
import type { TableElement } from "@/core/model/types";
import { cssFontFamily } from "@/core/styles/resolve";
import type { Style } from "@/core/styles/types";
import { tableGeometry, TABLE_TEXT_SCALE } from "@/core/table/geometry";
import { getMeasurer } from "@/core/text/measure";
import { textStyleFor } from "@/core/text/style";

export const TableBox = memo(function TableBox({ el, style }: { el: TableElement; style: Style }) {
  const g = useMemo(() => tableGeometry(el, style, getMeasurer()), [el, style]);
  const ts = textStyleFor(style, "body", el.fontScale * TABLE_TEXT_SCALE);
  const p = style.palette;
  const zebra = style.id === "data" || style.treatment.card === "filled";
  const strong = style.composition.header === "index-offset" ? p.text : p.text;
  return (
    <div
      data-el={el.id}
      role="table"
      style={{
        position: "absolute",
        left: el.frame.x,
        top: el.frame.y,
        width: el.frame.w,
        height: el.frame.h,
        fontFamily: cssFontFamily(ts.family),
        fontSize: ts.size,
        color: p.text,
      }}
    >
      {g.rows.map((row, ri) => (
        <div
          key={ri}
          role="row"
          style={{ position: "absolute", left: 0, top: row.y, width: el.frame.w, height: row.h }}
        >
          {zebra && !row.header && ri % 2 === (el.header ? 0 : 1) ? (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: p.surface,
                borderRadius: style.treatment.radius ? 4 : 0,
              }}
            />
          ) : null}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: row.header ? 3 : 1.5,
              background: row.header ? strong : p.line,
            }}
          />
          {row.cells.map((cell, ci) => (
            <div
              key={ci}
              role={row.header ? "columnheader" : "cell"}
              style={{
                position: "absolute",
                left: cell.x + g.padX,
                top: g.padY,
                width: cell.w - g.padX * 2,
                height: row.h - g.padY * 2,
                fontWeight: row.header ? Math.max(600, ts.weight + 200) : ts.weight,
              }}
            >
              {cell.text.lines.map((l, li) => (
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
                  {l.runs.map((r, j) => (
                    <span
                      key={j}
                      style={{
                        fontWeight: r.bold ? 700 : undefined,
                        fontStyle: r.italic ? "italic" : undefined,
                      }}
                    >
                      {r.text}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
});
