import { NextResponse } from "next/server";
import { MODELS, isConfigured } from "@/lib/ai/providers";
import { PROVIDERS } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Reports which providers have a key. Never returns the keys. */
export function GET() {
  return NextResponse.json({ providers: PROVIDERS.map((id) => ({ id, configured: isConfigured(id), model: MODELS[id]() })) });
}
