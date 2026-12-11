import type { SlideContent, LayoutId } from "../model/types";
import { templateContent } from "../edit/templates";

import type { EditOp, EditRequest, GenerateRequest, StyleSpec } from "./contract";
import type { z } from "zod";
import type { OutlineItemSchema } from "./contract";

/**
 * Deterministic provider used for development and e2e (LLM_MOCK=1, SPEC 9.1).
 * Same input always gives the same output; no network calls.
 */

type OutlineItem = z.infer<typeof OutlineItemSchema>;

const MIDDLE: LayoutId[] = [
  "title-body",
  "three-column",
  "big-number",
  "timeline",
  "comparison",
  "quote",
  "process",
  "two-column",
  "image-text",
  "chart",
  "table",
  "diagram",
];

export function hash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export function splitSentences(text: string): string[] {
  return text
    .split(/[\n\r]+|(?<=[.!?])\s+/u)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length > 2);
}

function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return `${(at > max * 0.5 ? cut.slice(0, at) : cut).replace(/[,;:]$/, "")}…`;
}

function shorten(s: string, words = 12): string {
  const w = s.split(" ");
  return w.length <= words ? s : `${w.slice(0, words).join(" ")}…`;
}

export function mockOutline(req: GenerateRequest): { title: string; items: OutlineItem[] } {
  const seed = hash(`${req.source.text}|${req.slideCount}|${req.mode}|${req.language}`);
  const sentences = splitSentences(req.source.text);
  const title = clip(req.source.title ?? sentences[0] ?? "Презентация", 80);
  const n = req.slideCount;
  const pool = sentences.length ? sentences : [title];
  const items: OutlineItem[] = [];
  for (let i = 0; i < n; i++) {
    const layoutHint: LayoutId =
      i === 0 ? "title" : i === n - 1 ? "closing" : MIDDLE[(seed + i * 7) % MIDDLE.length];
    const start = (i * 3) % pool.length;
    const keyPoints = [0, 1, 2]
      .map((k) => pool[(start + k) % pool.length])
      .filter((s): s is string => Boolean(s))
      .map((s) => (req.mode === "rewrite" ? shorten(s, 10) : clip(s, 180)));
    items.push({
      index: i,
      intent:
        i === 0
          ? title
          : i === n - 1
            ? req.language === "ru"
              ? "Выводы"
              : "Takeaways"
            : clip(pool[start] ?? title, 60),
      layoutHint,
      keyPoints,
    });
  }
  return { title, items };
}

export function mockSlide(item: OutlineItem, req: GenerateRequest): SlideContent {
  const base: SlideContent = structuredClone(
    templateContent(item.layoutHint as Exclude<LayoutId, "freeform">, req.language),
  );
  const points = item.keyPoints;
  if (item.layoutHint === "title" || item.layoutHint === "closing" || item.layoutHint === "section") {
    base.title = item.intent;
    if (points[0]) base.subtitle = points[0];
    return base;
  }
  base.title = item.intent;
  if (base.bullets) base.bullets = points.slice(0, 6);
  if (base.text !== undefined && points[0]) base.text = points.join(" ");
  if (base.takeaway && points[1]) base.takeaway = points[1];
  return base;
}

const TRANSFORM = /сократ|короч|перев|расшир|длиннее|тон|shorte|translat|expand|longer|tone/i;

const TRANSLATE: Record<"ru" | "en", string> = { ru: "[перевод] ", en: "[translation] " };

function editWords(text: string, cmd: string, lang: "ru" | "en"): string {
  if (/сократ|короче|shorter|shorten/i.test(cmd)) return shorten(text, 8);
  if (/перев|translat/i.test(cmd)) return `${TRANSLATE[lang]}${text}`;
  if (/тон|tone/i.test(cmd)) return text.replace(/!/g, ".");
  if (/расшир|длиннее|expand|longer/i.test(cmd))
    return `${text} Подробнее: это подтверждено данными проекта.`;
  return text;
}

export function mockEdit(req: EditRequest): { ops: EditOp[]; summary: string } {
  const cmd = req.command;
  const ops: EditOp[] = [];
  const ru = req.language === "ru";
  const slides = req.deck.slides;
  const targets = new Set(req.targetIds);
  const ruSummary = (n: number) => (n ? `Изменено объектов: ${n}` : "Команда не распознана в mock-режиме");
  const enSummary = (n: number) => (n ? `Changed items: ${n}` : "Command not recognised in mock mode");

  if (/добав|insert|add/i.test(cmd)) {
    const after = slides.find((s) => targets.has(s.id)) ?? slides[slides.length - 1];
    ops.push({
      op: "insert_slide",
      afterSlideId: after?.id ?? null,
      layoutId: "title-body",
      content: {
        title: ru ? "Новый слайд" : "New slide",
        bullets: [ru ? "Пункт из AI-правки" : "Item from AI edit"],
      },
    });
  } else if (/график|chart|diagram|диаграмм/i.test(cmd) && req.scope === "element") {
    const el = slides.flatMap((s) => s.textElements).find((e) => targets.has(e.id));
    if (el) {
      const chart = templateContent("chart", req.language).chart;
      if (chart) ops.push({ op: "convert_element", elementId: el.id, to: "chart", data: { chart } });
    }
  } else if (/таблиц|table/i.test(cmd) && req.scope === "element") {
    const el = slides.flatMap((s) => s.textElements).find((e) => targets.has(e.id));
    if (el) {
      const table = templateContent("table", req.language).table;
      if (table) ops.push({ op: "convert_element", elementId: el.id, to: "table", data: { table } });
    }
  } else if (req.scope === "element") {
    for (const s of slides) {
      for (const el of s.textElements) {
        if (!targets.has(el.id)) continue;
        ops.push({
          op: "update_text",
          elementId: el.id,
          paragraphs: [editWords(el.text, cmd, req.language)],
        });
      }
    }
  } else if (req.scope === "slide" && TRANSFORM.test(cmd)) {
    const s = slides.find((x) => targets.has(x.id));
    if (s) {
      const c = structuredClone(s.content);
      if (c.bullets) c.bullets = c.bullets.map((b) => editWords(b, cmd, req.language));
      if (c.text) c.text = editWords(c.text, cmd, req.language);
      if (c.takeaway) c.takeaway = editWords(c.takeaway, cmd, req.language);
      ops.push({ op: "replace_slide_content", slideId: s.id, content: c });
    }
  } else if (req.scope === "deck" && /удал|delete|remove/i.test(cmd) && slides.length > 1) {
    ops.push({ op: "delete_slide", slideId: slides[slides.length - 1]!.id });
  } else if (req.scope === "deck" && TRANSFORM.test(cmd)) {
    for (const s of slides) {
      const c = structuredClone(s.content);
      if (c.bullets) c.bullets = c.bullets.map((b) => editWords(b, cmd, req.language));
      if (c.text) c.text = editWords(c.text, cmd, req.language);
      if (c.takeaway) c.takeaway = editWords(c.takeaway, cmd, req.language);
      ops.push({ op: "replace_slide_content", slideId: s.id, content: c });
    }
  }

  const n = ops.length;
  return { ops, summary: ru ? ruSummary(n) : enSummary(n) };
}

const PALETTES: StyleSpec["palette"][] = [
  {
    bg: "#FBF8F3",
    surface: "#FFFFFF",
    text: "#1C1A17",
    muted: "#6B655C",
    accent: "#B4442B",
    accent2: "#2F6F5E",
    line: "#D9D2C5",
    onAccent: "#FFFFFF",
  },
  {
    bg: "#0E1116",
    surface: "#171C24",
    text: "#EDEFF2",
    muted: "#9AA3B2",
    accent: "#7CE38B",
    accent2: "#4EA8DE",
    line: "#2A3240",
    onAccent: "#0E1116",
  },
  {
    bg: "#F4F6FA",
    surface: "#FFFFFF",
    text: "#111827",
    muted: "#5B6475",
    accent: "#2446D6",
    accent2: "#0EA5A4",
    line: "#D5DBE7",
    onAccent: "#FFFFFF",
  },
  {
    bg: "#F6F1EA",
    surface: "#FFF9F1",
    text: "#2B2118",
    muted: "#7A6A58",
    accent: "#A6572B",
    accent2: "#8C7A3B",
    line: "#E3D7C6",
    onAccent: "#FFFFFF",
  },
];

export function mockStyle(prompt: string, language: "ru" | "en"): StyleSpec {
  const h = hash(prompt.toLowerCase());
  const palette = PALETTES[h % PALETTES.length]!;
  const bases = ["editorial", "swiss", "noir", "atelier", "data"] as const;
  const dark = /т[её]мн|dark|noir|ночн/i.test(prompt);
  const baseStyleId = dark ? "noir" : bases[h % bases.length]!;
  const chosen = dark ? PALETTES[1]! : palette;
  return {
    name: clip(prompt.trim() || (language === "ru" ? "Мой стиль" : "My style"), 40),
    description:
      language === "ru" ? "Стиль, созданный по описанию (mock)" : "Style generated from prompt (mock)",
    baseStyleId,
    palette: chosen,
  };
}
