import type { Color, ColorToken, TextRole } from "../model/types";
import type { RoleStyle, Style } from "./types";

export function resolveColor(style: Style, color: Color | undefined, fallback: ColorToken = "text"): string {
  const c = color ?? fallback;
  if (c.startsWith("#")) return c;
  return style.palette[c as ColorToken];
}

export type ResolvedFont = {
  family: string;
  weight: number;
  italic: boolean;
  size: number;
  lineHeight: number;
  /** Letter spacing in slide units. */
  tracking: number;
  uppercase: boolean;
};

export function roleFont(style: Style, role: TextRole, scale = 1): ResolvedFont {
  const r: RoleStyle = style.roles[role];
  const size = r.size * scale;
  return {
    family: style.fonts[r.font],
    weight: r.weight,
    italic: !!r.italic,
    size,
    lineHeight: r.lineHeight,
    tracking: (r.tracking ?? 0) * size,
    uppercase: !!r.uppercase,
  };
}

export function cssFontFamily(family: string): string {
  return `"${family}", ui-sans-serif, system-ui, sans-serif`;
}
