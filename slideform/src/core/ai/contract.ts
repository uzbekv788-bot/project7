import { z } from "zod";
import { SlideContentSchema, LayoutIdSchema } from "../model/schema";

/** Shared request/response contract for the AI route handlers (SPEC 9.3–9.4). */

export const ProviderIdSchema = z.enum(["auto", "gemini", "groq"]);
export type ProviderPreference = z.infer<typeof ProviderIdSchema>;

export const LanguageSchema = z.enum(["ru", "en"]);

export const GenerateRequestSchema = z.object({
  source: z.object({
    kind: z.enum(["prompt", "text", "file"]),
    text: z.string().min(1).max(120_000),
    title: z.string().max(200).optional(),
  }),
  mode: z.enum(["preserve", "rewrite"]),
  slideCount: z.number().int().min(3).max(20),
  styleId: z.string().min(1).max(64),
  language: LanguageSchema,
  provider: ProviderIdSchema.default("auto"),
  fallback: z.boolean().default(true),
});
export type GenerateRequest = z.infer<typeof GenerateRequestSchema>;

/** One outline entry; the plan is sent before any slide content (SPEC 9.3, step 1). */
export const OutlineItemSchema = z.object({
  index: z.number().int().min(0),
  intent: z.string().max(200),
  layoutHint: LayoutIdSchema,
  keyPoints: z.array(z.string().max(200)).max(8),
});

export const SlideEventSchema = z.object({
  index: z.number().int().min(0),
  layoutId: LayoutIdSchema,
  content: SlideContentSchema,
});

/** SSE event names and payloads (SPEC 9.3). */
export type GenerateEvent =
  | { event: "meta"; data: { provider: "gemini" | "groq" | "mock"; model: string; fallbackFrom: string[] } }
  | { event: "outline"; data: { title: string; items: z.infer<typeof OutlineItemSchema>[] } }
  | { event: "slide"; data: z.infer<typeof SlideEventSchema> }
  | { event: "warning"; data: { message: string } }
  | { event: "error"; data: { message: string; retryable: boolean } }
  | { event: "done"; data: { count: number } };

/** Edit operations (SPEC 9.4). */
export const EditOpSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("update_text"),
    elementId: z.string(),
    paragraphs: z.array(z.string().max(600)).max(16),
  }),
  z.object({
    op: z.literal("replace_slide_content"),
    slideId: z.string(),
    layoutId: LayoutIdSchema.optional(),
    content: SlideContentSchema,
  }),
  z.object({
    op: z.literal("insert_slide"),
    afterSlideId: z.string().nullable(),
    layoutId: LayoutIdSchema,
    content: SlideContentSchema,
  }),
  z.object({ op: z.literal("delete_slide"), slideId: z.string() }),
  z.object({ op: z.literal("move_slide"), slideId: z.string(), toIndex: z.number().int().min(0) }),
  z.object({
    op: z.literal("convert_element"),
    elementId: z.string(),
    to: z.enum(["chart", "table", "diagram"]),
    data: SlideContentSchema.pick({ chart: true, table: true, diagram: true }),
  }),
  z.object({ op: z.literal("set_style"), styleId: z.string() }),
]);
export type EditOp = z.infer<typeof EditOpSchema>;

/** Compact deck representation sent to /api/edit (text only, no geometry). */
export const CompactDeckSchema = z.object({
  slides: z
    .array(
      z.object({
        id: z.string(),
        layoutId: LayoutIdSchema,
        content: SlideContentSchema,
        textElements: z.array(z.object({ id: z.string(), text: z.string().max(4000) })).max(60),
      }),
    )
    .max(30),
});

export const EditRequestSchema = z.object({
  scope: z.enum(["element", "slide", "deck"]),
  command: z.string().min(1).max(500),
  targetIds: z.array(z.string()).max(60),
  deck: CompactDeckSchema,
  language: LanguageSchema,
  provider: ProviderIdSchema.default("auto"),
  fallback: z.boolean().default(true),
});
export type EditRequest = z.infer<typeof EditRequestSchema>;

export const EditResponseSchema = z.object({
  ops: z.array(EditOpSchema).max(60),
  summary: z.string().max(300),
  meta: z.object({
    provider: z.enum(["gemini", "groq", "mock"]),
    model: z.string(),
    fallbackFrom: z.array(z.string()),
  }),
});
export type EditResponse = z.infer<typeof EditResponseSchema>;

/** Custom style request (SPEC 9.5 / stage 6.8). Returns a palette spec that maps onto the Style model. */
export const StyleRequestSchema = z.object({
  prompt: z.string().min(1).max(500),
  language: LanguageSchema,
  provider: ProviderIdSchema.default("auto"),
  fallback: z.boolean().default(true),
});

const HEX = /^#[0-9a-fA-F]{6}$/;
export const StyleSpecSchema = z.object({
  name: z.string().min(1).max(40),
  description: z.string().max(200),
  baseStyleId: z.enum(["editorial", "swiss", "noir", "atelier", "data"]),
  palette: z.object({
    bg: z.string().regex(HEX),
    surface: z.string().regex(HEX),
    text: z.string().regex(HEX),
    muted: z.string().regex(HEX),
    accent: z.string().regex(HEX),
    accent2: z.string().regex(HEX),
    line: z.string().regex(HEX),
    onAccent: z.string().regex(HEX),
  }),
});
export type StyleSpec = z.infer<typeof StyleSpecSchema>;

export const ProvidersResponseSchema = z.object({
  mock: z.boolean(),
  providers: z.array(
    z.object({
      id: z.enum(["gemini", "groq"]),
      configured: z.boolean(),
      model: z.string(),
    }),
  ),
  fallbackChain: z.object({ generate: z.array(z.string()), edit: z.array(z.string()) }),
});
export type ProvidersResponse = z.infer<typeof ProvidersResponseSchema>;

export type OutlineItem = z.infer<typeof OutlineItemSchema>;
