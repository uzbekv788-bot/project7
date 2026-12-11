import { StyleRequestSchema } from "@/core/ai/contract";
import { jsonError, mockDelayMs, routeRequest } from "@/core/ai/router";
import { mockStyle } from "@/core/ai/mock";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const parsed = StyleRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "Некорректный запрос", { issues: parsed.error.issues.length });
  const route = routeRequest("style", parsed.data.provider, parsed.data.fallback, req);
  if (!route.ok) return jsonError(route.status, route.message, { fallbackFrom: route.fallbackFrom });
  await new Promise((res) => setTimeout(res, mockDelayMs()));
  const spec = mockStyle(parsed.data.prompt, parsed.data.language);
  return Response.json({ style: spec, meta: { ...route.routed } });
}
