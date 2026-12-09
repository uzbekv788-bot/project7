/** Logical slide canvas (16:9). PPTX: 1 in = 144 units; PDF: 1 pt = 2 units. */
export const SLIDE_W = 1920;
export const SLIDE_H = 1080;

export type LayoutId =
  | "title"
  | "section"
  | "title-body"
  | "two-column"
  | "three-column"
  | "quote"
  | "big-number"
  | "comparison"
  | "timeline"
  | "process"
  | "image-text"
  | "image-full"
  | "table"
  | "chart"
  | "diagram"
  | "closing"
  | "freeform";

export type Density = "comfortable" | "compact";

export type Frame = { x: number; y: number; w: number; h: number; rotation?: number };

/** Palette token or a literal CSS hex colour. */
export type ColorToken = "text" | "muted" | "accent" | "accent2" | "bg" | "surface" | "line" | "onAccent";
export type Color = ColorToken | `#${string}`;

export type Run = { text: string; bold?: boolean; italic?: boolean; underline?: boolean; color?: Color };
export type Paragraph = { runs: Run[]; list?: "bullet" | "number"; level?: 0 | 1 };

export type TextRole =
  "title" | "subtitle" | "eyebrow" | "heading" | "body" | "caption" | "quote" | "metric" | "label" | "footer";

export type Align = "left" | "center" | "right";
export type VAlign = "top" | "middle" | "bottom";

type ElementBase = {
  id: string;
  frame: Frame;
  /** Slot of the layout this element was produced for (e.g. "title", "col-1-body"). */
  slot?: string;
  /** Manually moved/resized: keeps its frame when the layout is recomputed. */
  locked?: boolean;
  /** Decorative element produced by the style. */
  decor?: boolean;
};

export type TextElement = ElementBase & {
  kind: "text";
  role: TextRole;
  paragraphs: Paragraph[];
  /** Multiplier on the role's base size (auto-fit and the font-size slider). */
  fontScale: number;
  align?: Align;
  vAlign?: VAlign;
  color?: Color;
};

export type ImageElement = ElementBase & {
  kind: "image";
  /** "asset:<id>" (IndexedDB), "builtin:<name>" (vector cover) or a data URL. */
  src: string;
  fit: "cover" | "contain";
  radius?: number;
  /** Per-corner radii [top-left, top-right, bottom-right, bottom-left]; overrides `radius`. */
  radii?: [number, number, number, number];
  alt?: string;
};

export type TableElement = ElementBase & {
  kind: "table";
  rows: string[][];
  header: boolean;
  /** Relative column widths (sum is normalised). */
  colWidths: number[];
  fontScale: number;
};

export type ChartType = "bar" | "column" | "line" | "area" | "pie" | "donut";
export type ChartData = {
  type: ChartType;
  categories: string[];
  series: { name: string; values: number[] }[];
  unit?: string;
  showValues?: boolean;
};

export type ChartElement = ElementBase & { kind: "chart"; chart: ChartData; fontScale: number };

export type DiagramVariant = "flow" | "cycle" | "tree";
export type DiagramData = {
  variant: DiagramVariant;
  nodes: { id: string; label: string }[];
  edges: { from: string; to: string; label?: string }[];
};

export type DiagramElement = ElementBase & { kind: "diagram"; diagram: DiagramData; fontScale: number };

export type ShapeElement = ElementBase & {
  kind: "shape";
  shape: "rect" | "ellipse" | "line";
  fill?: Color;
  stroke?: Color;
  strokeWidth?: number;
  radius?: number;
};

export type SlideElement =
  TextElement | ImageElement | TableElement | ChartElement | DiagramElement | ShapeElement;
export type ElementKind = SlideElement["kind"];

/**
 * Semantic slide content: what the LLM produces and what layouts consume.
 * Strings support inline **bold** and *italic*.
 */
export type SlideContent = {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  text?: string;
  bullets?: string[];
  columns?: { heading?: string; text?: string; bullets?: string[] }[];
  quote?: { text: string; author?: string; role?: string };
  metrics?: { value: string; label: string; note?: string }[];
  steps?: { title: string; text?: string; date?: string }[];
  table?: { header: string[]; rows: string[][] };
  chart?: ChartData;
  diagram?: DiagramData;
  image?: { src: string; alt?: string };
  takeaway?: string;
  footer?: string;
};

export type Slide = {
  id: string;
  layoutId: LayoutId;
  density: Density;
  content: SlideContent;
  elements: SlideElement[];
  background?: Color;
  notes?: string;
  /** Created by moving overflowing material from the referenced slide. */
  continuationOf?: string;
};

export type Deck = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  styleId: string;
  language: string;
  slides: Slide[];
  source?: { kind: "prompt" | "text" | "docx" | "pdf" | "pptx"; name?: string; mode: "preserve" | "rewrite" };
  version: 1;
};
