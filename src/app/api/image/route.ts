import { NextResponse } from "next/server";
import { MissingKeyError } from "@/lib/gemini";
import { generateImage, ImageQuotaError } from "@/lib/image";
import { isLocalMock, rateLimit } from "@/lib/rateLimit";
import { imageInputSchema } from "@/lib/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 26;

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!isLocalMock(ip) && !rateLimit(`img:${ip}`, 6)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const parsed = imageInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "validation" }, { status: 400 });
  }

  try {
    return NextResponse.json({ image: await generateImage(parsed.data) });
  } catch (err) {
    if (err instanceof MissingKeyError) return NextResponse.json({ error: "missing_key" }, { status: 500 });
    if (err instanceof ImageQuotaError) return NextResponse.json({ error: "image_quota" }, { status: 429 });
    console.error("image_failed", err);
    return NextResponse.json({ error: "image_failed" }, { status: 502 });
  }
}
