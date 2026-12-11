"use client";

import { Mark, mergeAttributes } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef } from "react";
import type { Paragraph, TextElement } from "@/core/model/types";
import { cssFontFamily, resolveColor } from "@/core/styles/resolve";
import type { Style } from "@/core/styles/types";
import { layoutText } from "@/core/text/layout";
import { getMeasurer } from "@/core/text/measure";
import { elementTextStyle } from "@/core/text/style";
import { useActiveText } from "./active-text";
import { docToParagraphs, paragraphsToDoc } from "./tiptap-doc";

/** Colour mark holding a palette token (or hex), resolved against the deck style. */
export const TokenColor = Mark.create<{ resolve: (c: string) => string }>({
  name: "tokenColor",
  addOptions() {
    return { resolve: (c: string) => c };
  },
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-color"),
        renderHTML: (attrs) =>
          attrs.color
            ? { "data-color": attrs.color, style: `color:${this.options.resolve(attrs.color)}` }
            : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-color]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },
});

/**
 * Inline rich-text editor placed exactly over the text box (inside the scaled canvas).
 * Commits paragraphs on exit; reports live overflow while typing.
 */
export function InlineText({
  el,
  style,
  onCommit,
  onExit,
}: {
  el: TextElement;
  style: Style;
  onCommit: (paragraphs: Paragraph[]) => void;
  onExit: () => void;
}) {
  const ts = elementTextStyle(style, el);
  const color = resolveColor(style, el.color, style.roles[el.role].color);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;
  const exitRef = useRef(onExit);
  exitRef.current = onExit;
  const initial = useRef(el.paragraphs);
  // Latest content, kept in a ref: the editor instance is destroyed before our cleanup runs.
  const latest = useRef(el.paragraphs);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        link: false,
        dropcursor: false,
        gapcursor: false,
      }),
      TokenColor.configure({ resolve: (c) => resolveColor(style, c as never) }),
    ],
    content: paragraphsToDoc(el.paragraphs),
    autofocus: "end",
    editorProps: {
      attributes: {
        "aria-label": "Редактирование текста",
        "data-testid": "inline-editor",
        spellcheck: "true",
      },
      handleKeyDown: (_view, event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          exitRef.current();
          return true;
        }
        return false;
      },
    },
    onCreate: ({ editor }) => {
      editor.commands.selectAll();
      useActiveText.setState({ editor });
    },
    onUpdate: ({ editor }) => {
      const ps = docToParagraphs(editor.getJSON());
      latest.current = ps;
      const l = layoutText(getMeasurer(), ps, ts, el.frame, el.align, el.vAlign);
      useActiveText.setState((s) => ({ overflow: l.overflow, tick: s.tick + 1 }));
    },
    onSelectionUpdate: () => useActiveText.setState((s) => ({ tick: s.tick + 1 })),
  });

  // Commit on unmount (selection change, click outside, Esc).
  useEffect(() => {
    if (!editor) return;
    const before = JSON.stringify(initial.current);
    return () => {
      const ps = latest.current;
      if (JSON.stringify(ps) !== before) commitRef.current(ps);
      useActiveText.setState({ editor: null, overflow: false });
    };
  }, [editor]);

  const justify = el.vAlign === "middle" ? "center" : el.vAlign === "bottom" ? "flex-end" : "flex-start";
  const lh = ts.size * ts.lineHeight;
  return (
    <div
      data-inline-editor
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        left: el.frame.x,
        top: el.frame.y,
        width: el.frame.w,
        minHeight: el.frame.h,
        display: "flex",
        flexDirection: "column",
        justifyContent: justify,
        color,
        fontFamily: cssFontFamily(ts.family),
        fontWeight: ts.weight,
        fontStyle: ts.italic ? "italic" : "normal",
        fontSize: ts.size,
        lineHeight: `${lh}px`,
        letterSpacing: ts.tracking ? `${ts.tracking}px` : undefined,
        textTransform: ts.uppercase ? "uppercase" : undefined,
        textAlign: el.align ?? "left",
        zIndex: 5,
        cursor: "text",
        ["--para-gap" as string]: `${ts.size * 0.5}px`,
        ["--list-gap" as string]: `${ts.size * 0.32}px`,
        ["--indent" as string]: `${ts.size * 1.15}px`,
        ["--bold" as string]: String(ts.boldWeight ?? 700),
        ["--marker" as string]: el.color ? color : resolveColor(style, "accent"),
        ["--bullet" as string]: JSON.stringify(ts.bullet ?? "•"),
      }}
    >
      <EditorContent editor={editor} className="slide-inline-editor" />
    </div>
  );
}
