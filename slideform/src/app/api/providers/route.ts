import { candidates, isMock, providerStatus } from "@/core/ai/router";
import type { ProvidersResponse } from "@/core/ai/contract";

export const dynamic = "force-dynamic";

export function GET() {
  const status = providerStatus();
  const body: ProvidersResponse = {
    mock: isMock(),
    providers: [
      { id: "gemini", ...status.gemini },
      { id: "groq", ...status.groq },
    ],
    fallbackChain: {
      generate: candidates("generate", "auto"),
      edit: candidates("edit", "auto"),
    },
  };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
