import { GenerateRequestSchema, type GenerateEvent } from "@/core/ai/contract";
import { jsonError, mockDelayMs, routeRequest } from "@/core/ai/router";
import { mockOutline, mockSlide } from "@/core/ai/mock";

export const dynamic = "force-dynamic";

const encoder = new TextEncoder();

function frame(e: GenerateEvent): Uint8Array {
  return encoder.encode(`event: ${e.event}\ndata: ${JSON.stringify(e.data)}\n\n`);
}

/** POST /api/generate → text/event-stream (SPEC 9.3): meta, outline, slide*, done. */
export async function POST(req: Request) {
  const parsed = GenerateRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "Некорректный запрос", { issues: parsed.error.issues.length });
  const route = routeRequest("generate", parsed.data.provider, parsed.data.fallback, req);
  if (!route.ok) return jsonError(route.status, route.message, { fallbackFrom: route.fallbackFrom });
  const routed = route.routed;

  const input = parsed.data;
  const signal = req.signal;
  const delay = mockDelayMs();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: GenerateEvent) => controller.enqueue(frame(e));
      try {
        send({ event: "meta", data: { ...routed } });
        const plan = mockOutline(input);
        send({ event: "outline", data: plan });
        let count = 0;
        for (const item of plan.items) {
          if (signal.aborted) break;
          await new Promise((res) => setTimeout(res, delay));
          if (signal.aborted) break;
          send({
            event: "slide",
            data: { index: item.index, layoutId: item.layoutHint, content: mockSlide(item, input) },
          });
          count++;
        }
        send({ event: "done", data: { count } });
      } catch {
        send({ event: "error", data: { message: "Генерация прервана", retryable: true } });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
