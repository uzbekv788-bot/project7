"use client";

import { memo } from "react";
import type { ImageElement } from "@/core/model/types";
import type { Style } from "@/core/styles/types";
import { useImageUrl } from "@/store/assets";
import { BuiltinCover } from "./covers";

export const ImageBox = memo(function ImageBox({ el, style }: { el: ImageElement; style: Style }) {
  const builtin = el.src.startsWith("builtin:") ? el.src.slice(8) : null;
  const resolved = useImageUrl(builtin ? "" : el.src);
  const url = builtin ? null : resolved;
  return (
    <div
      data-el={el.id}
      role="img"
      aria-label={el.alt ?? ""}
      style={{
        position: "absolute",
        left: el.frame.x,
        top: el.frame.y,
        width: el.frame.w,
        height: el.frame.h,
        overflow: "hidden",
        borderRadius: el.radii ? el.radii.map((r) => `${r}px`).join(" ") : (el.radius ?? 0),
        background: style.palette.surface,
      }}
    >
      {builtin ? (
        <BuiltinCover name={builtin} palette={style.palette} fit={el.fit} />
      ) : url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={el.alt ?? ""}
          draggable={false}
          style={{ width: "100%", height: "100%", objectFit: el.fit, display: "block" }}
        />
      ) : null}
    </div>
  );
});
