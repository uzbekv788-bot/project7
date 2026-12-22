import { NextResponse, type NextRequest } from "next/server";
import { AiError } from "@/lib/ai/errors";
import { generateQuestions } from "@/lib/ai/generate";
import { requestSchema } from "@/lib/ai/schema";
import { createRateLimiter } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const limit = createRateLimiter(Number(process.env.RATE_LIMIT_PER_10_MIN) || 30, 10 * 60_000);

const fail = (e: AiError) =>
  NextResponse.json(
    { error: { code: e.code, message: e.message, retryAfter: e.retryAfter } },
    { status: e.status, headers: e.retryAfter ? { "Retry-After": String(e.retryAfter) } : undefined },
  );

export async function POST(req: NextRequest) {
  // Browsers send Origin on POST. Other sites must not spend this server's AI quota.
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && URL.canParse(origin) && new URL(origin).host !== host) return fail(new AiError("bad_request", "Cross-site requests aren't allowed.", 403));

  const ip = req.headers.get("x-nf-client-connection-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const gate = limit(ip);
  if (!gate.ok) return fail(new AiError("rate_limited", "You've generated a lot of quizzes in a short time.", 429, gate.retryAfter));

  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(new AiError("bad_request", "Those quiz settings aren't valid.", 400));

  try {
    return NextResponse.json(await generateQuestions(parsed.data), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof AiError) return fail(e);
    console.error("[generate]", e);
    return fail(new AiError("provider_error", "Something went wrong while generating.", 500));
  }
}
