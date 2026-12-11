import { EditRequestSchema, type EditResponse } from "@/core/ai/contract";
import { jsonError, mockDelayMs, routeRequest } from "@/core/ai/router";
import { mockEdit } from "@/core/ai/mock";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const parsed = EditRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "Некорректный запрос", { issues: parsed.error.issues.length });
  const route = routeRequest("edit", parsed.data.provider, parsed.data.fallback, req);
  if (!route.ok) return jsonError(route.status, route.message, { fallbackFrom: route.fallbackFrom });
  await new Promise((res) => setTimeout(res, mockDelayMs()));
  const { ops, summary } = mockEdit(parsed.data);
  const body: EditResponse = { ops, summary, meta: { ...route.routed } };
  return Response.json(body);
}
