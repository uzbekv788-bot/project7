import type { TextElement, TextRole } from "../model/types";
import { roleFont } from "../styles/resolve";
import type { Style } from "../styles/types";
import type { TextStyle } from "./layout";

export function textStyleFor(style: Style, role: TextRole, scale = 1): TextStyle {
  const f = roleFont(style, role, scale);
  return {
    family: f.family,
    weight: f.weight,
    italic: f.italic,
    size: f.size,
    lineHeight: f.lineHeight,
    tracking: f.tracking,
    uppercase: f.uppercase,
    boldWeight: Math.min(800, Math.max(600, f.weight + 200)),
    bullet: style.treatment.bullet,
  };
}

export function elementTextStyle(style: Style, el: TextElement): TextStyle {
  return textStyleFor(style, el.role, el.fontScale);
}
