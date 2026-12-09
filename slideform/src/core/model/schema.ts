import { z } from "zod";

export const layoutIds = [
  "title",
  "section",
  "title-body",
  "two-column",
  "three-column",
  "quote",
  "big-number",
  "comparison",
  "timeline",
  "process",
  "image-text",
  "image-full",
  "table",
  "chart",
  "diagram",
  "closing",
] as const;

export const LayoutIdSchema = z.enum([...layoutIds, "freeform"]);

export const ChartDataSchema = z.object({
  type: z.enum(["bar", "column", "line", "area", "pie", "donut"]),
  categories: z.array(z.string()).min(1).max(24),
  series: z
    .array(z.object({ name: z.string(), values: z.array(z.number()) }))
    .min(1)
    .max(6),
  unit: z.string().max(12).optional(),
  showValues: z.boolean().optional(),
});

export const DiagramDataSchema = z.object({
  variant: z.enum(["flow", "cycle", "tree"]),
  nodes: z
    .array(z.object({ id: z.string(), label: z.string().max(80) }))
    .min(2)
    .max(10),
  edges: z.array(z.object({ from: z.string(), to: z.string(), label: z.string().optional() })).max(16),
});

export const SlideContentSchema = z.object({
  eyebrow: z.string().max(60).optional(),
  title: z.string().max(200).optional(),
  subtitle: z.string().max(300).optional(),
  text: z.string().max(4000).optional(),
  bullets: z.array(z.string().max(600)).max(16).optional(),
  columns: z
    .array(
      z.object({
        heading: z.string().max(120).optional(),
        text: z.string().max(1500).optional(),
        bullets: z.array(z.string().max(400)).max(10).optional(),
      }),
    )
    .max(4)
    .optional(),
  quote: z
    .object({ text: z.string().max(800), author: z.string().optional(), role: z.string().optional() })
    .optional(),
  metrics: z
    .array(
      z.object({
        value: z.string().max(16),
        label: z.string().max(160),
        note: z.string().max(200).optional(),
      }),
    )
    .max(6)
    .optional(),
  steps: z
    .array(
      z.object({
        title: z.string().max(120),
        text: z.string().max(400).optional(),
        date: z.string().max(30).optional(),
      }),
    )
    .max(12)
    .optional(),
  table: z.object({ header: z.array(z.string()), rows: z.array(z.array(z.string())).max(40) }).optional(),
  chart: ChartDataSchema.optional(),
  diagram: DiagramDataSchema.optional(),
  image: z.object({ src: z.string(), alt: z.string().optional() }).optional(),
  takeaway: z.string().max(600).optional(),
  footer: z.string().max(300).optional(),
});

export type SlideContentInput = z.infer<typeof SlideContentSchema>;
