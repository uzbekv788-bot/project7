import { DIAGRAM_TEXT_SCALE, diagramGeometry } from "../diagram/geometry";
import { LAYOUTS } from "../layout/layouts";
import type { LayoutCtx } from "../layout/builder";
import { uid } from "../model/ids";
import type {
  Density,
  LayoutId,
  Slide,
  SlideContent,
  SlideElement,
  TextElement,
  TextRole,
} from "../model/types";
import type { Style } from "../styles/types";
import { tableGeometry } from "../table/geometry";
import { layoutText } from "../text/layout";
import type { Measurer } from "../text/measure";
import { elementTextStyle, textStyleFor } from "../text/style";
import { ALTERNATIVES, convertContent, splitCandidates, withinCapacity } from "./convert";

const STEP = 0.04;

/** Does the element's content fit its frame at the given font scale? */
export function elementFits(el: SlideElement, style: Style, m: Measurer, scale?: number): boolean {
  switch (el.kind) {
    case "text": {
      const st = elementTextStyle(style, { ...el, fontScale: scale ?? el.fontScale });
      return !layoutText(m, el.paragraphs, st, el.frame, el.align, el.vAlign).overflow;
    }
    case "table":
      return !tableGeometry(el, style, m, scale ?? el.fontScale).overflow;
    case "diagram": {
      const st = textStyleFor(style, "label", (scale ?? el.fontScale) * DIAGRAM_TEXT_SCALE);
      return !diagramGeometry(el.diagram, el.frame, st, m, style.minFontScale).overflow;
    }
    default:
      return true;
  }
}

export function overflowingElements(els: SlideElement[], style: Style, m: Measurer): SlideElement[] {
  return els.filter((el) => !elementFits(el, style, m));
}

/** Roles whose auto-fit scale is shared across a slide so that parallel blocks stay consistent. */
const SHARED_ROLES: TextRole[] = ["body", "heading", "label", "caption", "metric"];

export type AutoFitResult = { els: SlideElement[]; ok: boolean; minK: number };

/** Step 1 of the cascade: reduce font scale down to the style's minimum. */
export function autoFit(
  els: SlideElement[],
  style: Style,
  m: Measurer,
  minScale = style.minFontScale,
): AutoFitResult {
  const ks = new Map<string, number>();
  let ok = true;
  for (const el of els) {
    if (el.decor || (el.kind !== "text" && el.kind !== "table" && el.kind !== "diagram")) continue;
    if (el.kind === "text" && (el.locked || !el.paragraphs.length)) continue;
    const base = el.fontScale;
    // Display numbers may shrink further than running text without hurting legibility.
    const min = el.kind === "text" && el.role === "metric" ? Math.min(minScale, 0.5) : minScale;
    let k = 1;
    while (k >= min - 1e-6 && !elementFits(el, style, m, base * k)) k = Math.round((k - STEP) * 1000) / 1000;
    if (k < min - 1e-6) {
      ok = false;
      k = min;
    }
    ks.set(el.id, k);
  }
  // Share the scale within a role (e.g. all column bodies).
  const roleMin = new Map<TextRole, number>();
  for (const el of els) {
    if (el.kind !== "text" || !ks.has(el.id) || !SHARED_ROLES.includes(el.role)) continue;
    roleMin.set(el.role, Math.min(roleMin.get(el.role) ?? 1, ks.get(el.id)!));
  }
  let minK = 1;
  const out = els.map((el) => {
    if (!ks.has(el.id)) return el;
    const k = el.kind === "text" && roleMin.has(el.role) ? roleMin.get(el.role)! : ks.get(el.id)!;
    minK = Math.min(minK, k);
    if (k === 1 || !("fontScale" in el)) return el;
    return { ...el, fontScale: Math.round(el.fontScale * k * 1000) / 1000 } as SlideElement;
  });
  return { els: out, ok, minK };
}

export type FitCtx = {
  style: Style;
  m: Measurer;
  deckTitle: string;
  language?: string;
  index: number;
  total: number;
};

export type FitNote = "scaled" | "compact" | "layout-changed" | "split" | "overflow";

export type FittedSlide = { slide: Slide; notes: FitNote[] };

function layoutCtx(f: FitCtx, density: Density): LayoutCtx {
  return { style: f.style, density, index: f.index, total: f.total, deckTitle: f.deckTitle, m: f.m };
}

type Attempt = {
  layoutId: LayoutId;
  density: Density;
  content: SlideContent;
  els: SlideElement[];
  notes: FitNote[];
};

function tryLayout(
  content: SlideContent,
  layoutId: LayoutId,
  f: FitCtx,
  densities: Density[],
): Attempt | null {
  if (layoutId === "freeform" || !withinCapacity(layoutId, content)) return null;
  for (const density of densities) {
    const els = LAYOUTS[layoutId](content, layoutCtx(f, density));
    const r = autoFit(els, f.style, f.m);
    if (r.ok) {
      const notes: FitNote[] = [];
      if (r.minK < 1) notes.push("scaled");
      if (density === "compact") notes.push("compact");
      return { layoutId, density, content, els: r.els, notes };
    }
  }
  return null;
}

/** Steps 1–3 of the cascade: auto-fit → compact density → roomier layout. */
function tryAll(
  content: SlideContent,
  layoutId: LayoutId,
  f: FitCtx,
  preferCompact: boolean,
): Attempt | null {
  const densities: Density[] = preferCompact ? ["compact"] : ["comfortable", "compact"];
  const direct = tryLayout(content, layoutId, f, densities);
  if (direct) return direct;
  for (const alt of ALTERNATIVES[layoutId] ?? []) {
    const converted = convertContent(content, layoutId, alt);
    if (!converted) continue;
    const a = tryLayout(converted, alt, f, ["comfortable", "compact"]);
    if (a) return { ...a, notes: [...a.notes, "layout-changed"] };
  }
  return null;
}

const CONTINUED: Record<string, string> = { ru: "(продолжение)", en: "(continued)" };

/**
 * Lays out a slide and guarantees that no text leaves its frame:
 * auto-fit → compact → change layout → move material to continuation slides.
 */
export function fitSlide(
  input: { id?: string; layoutId: LayoutId; content: SlideContent; density?: Density; notes?: string },
  f: FitCtx,
  depth = 0,
): FittedSlide[] {
  const id = input.id ?? uid("sl");
  const make = (a: Attempt, extra: FitNote[] = []): FittedSlide => ({
    slide: {
      id,
      layoutId: a.layoutId,
      density: a.density,
      content: a.content,
      elements: a.els,
      notes: input.notes,
    },
    notes: [...a.notes, ...extra],
  });

  const direct = tryAll(input.content, input.layoutId, f, input.density === "compact");
  if (direct) return [make(direct)];

  if (depth < 8) {
    const continued = CONTINUED[f.language ?? "ru"] ?? CONTINUED.en;
    const candidates = splitCandidates(input.content, input.layoutId, continued);
    for (let ci = 0; ci < candidates.length; ci++) {
      let cand = candidates[ci];
      let first = tryAll(cand.first, input.layoutId, f, false);
      if (!first) continue;
      // Balance: avoid leaving a lonely remainder (e.g. 13 rows + 1 row).
      if (cand.k && cand.n && cand.n - cand.k < cand.k / 2) {
        const target = Math.ceil(cand.n / 2);
        const balanced = candidates.find((x) => x.k === target);
        const b = balanced && tryAll(balanced.first, input.layoutId, f, false);
        if (balanced && b) {
          cand = balanced;
          first = b;
        }
      }
      const rest = fitSlide(
        { layoutId: cand.restLayout, content: cand.rest },
        { ...f, index: f.index + 1 },
        depth + 1,
      );
      rest[0].slide.continuationOf = id;
      return [make(first, ["split"]), ...rest];
    }
  }

  // Emergency: allow going below the style minimum rather than clipping.
  for (const minScale of [0.6, 0.45, 0.3]) {
    if (input.layoutId === "freeform") break;
    const els = LAYOUTS[input.layoutId](input.content, layoutCtx(f, "compact"));
    const r = autoFit(els, f.style, f.m, minScale);
    if (r.ok)
      return [
        {
          slide: {
            id,
            layoutId: input.layoutId,
            density: "compact",
            content: input.content,
            elements: r.els,
          },
          notes: ["scaled", "compact", "overflow"],
        },
      ];
  }
  const els =
    input.layoutId === "freeform" ? [] : LAYOUTS[input.layoutId](input.content, layoutCtx(f, "compact"));
  return [
    {
      slide: { id, layoutId: input.layoutId, density: "compact", content: input.content, elements: els },
      notes: ["overflow"],
    },
  ];
}

export type DeckInput = { layoutId: LayoutId; content: SlideContent; id?: string; density?: Density };

/** Fits a whole deck: inserts continuation slides, then re-lays out with final page numbers. */
export function fitDeck(slides: DeckInput[], base: Omit<FitCtx, "index" | "total">): FittedSlide[] {
  const firstPass: FittedSlide[] = [];
  for (const s of slides) {
    const fitted = fitSlide(s, { ...base, index: firstPass.length, total: slides.length });
    firstPass.push(...fitted);
  }
  const total = firstPass.length;
  return firstPass.map((fs, index) => {
    const again = tryAll(
      fs.slide.content,
      fs.slide.layoutId,
      { ...base, index, total },
      fs.slide.density === "compact",
    );
    if (!again) return fs;
    return {
      slide: {
        ...fs.slide,
        layoutId: again.layoutId,
        density: again.density,
        content: again.content,
        elements: again.els,
      },
      notes: Array.from(new Set([...fs.notes, ...again.notes])),
    };
  });
}

export function isTextElement(el: SlideElement): el is TextElement {
  return el.kind === "text";
}
