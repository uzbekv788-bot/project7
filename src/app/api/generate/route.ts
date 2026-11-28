import { NextResponse } from "next/server";
import { generateInputSchema } from "@/lib/schema";
import { BusyError, generatePost, MissingKeyError } from "@/lib/gemini";
import { isLocalMock, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!isLocalMock(ip) && !rateLimit(ip)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "validation" }, { status: 400 });
  }

  const parsed = generateInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const output = await generatePost(parsed.data);
    return NextResponse.json(output);
  } catch (err) {
    if (err instanceof BusyError) {
      return NextResponse.json({ error: "busy" }, { status: 503 });
    }
    if (err instanceof MissingKeyError) {
      return NextResponse.json({ error: "missing_key" }, { status: 500 });
    }
    console.error("generation_failed", err);
    return NextResponse.json({ error: "generation_failed" }, { status: 502 });
  }
}
