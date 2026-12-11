import { StyleRequestSchema } from "@/core/ai/contract";
import { jsonError, mockDelayMs, resolveProvider } from "@/core/ai/router";
import { mockStyle } from "@/core/ai/mock";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const parsed = StyleRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "Некорректный запрос", { issues: parsed.error.issues.length });
  const r = resolveProvider();
  if (!r.ok) return jsonError(503, r.message);
  await new Promise((res) => setTimeout(res, mockDelayMs()));
  const spec = mockStyle(parsed.data.prompt, parsed.data.language);
  return Response.json({ style: spec, meta: { provider: r.provider, model: "mock-1", fallbackFrom: [] } });
}
