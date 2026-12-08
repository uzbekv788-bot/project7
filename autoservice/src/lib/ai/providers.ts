import "server-only";

export type ChatTurn = { role: "user" | "assistant"; content: string };
export type GenerateInput = { system: string; turns: ChatTurn[]; json?: boolean };
export type ProviderName = "gemini" | "groq";

const TIMEOUT_MS = 15_000;

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${new URL(url).host} ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text) as unknown;
}

async function gemini({ system, turns, json }: GenerateInput): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY не задан");
  const model = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
  const data = (await post(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    { "x-goog-api-key": key },
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: turns.map((t) => ({
        role: t.role === "assistant" ? "model" : "user",
        parts: [{ text: t.content }],
      })),
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 700,
        ...(json ? { responseMimeType: "application/json" } : {}),
      },
    },
  )) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text.trim()) throw new Error("Gemini вернул пустой ответ");
  return text;
}

async function groq({ system, turns, json }: GenerateInput): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY не задан");
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  const data = (await post(
    "https://api.groq.com/openai/v1/chat/completions",
    { Authorization: `Bearer ${key}` },
    {
      model,
      temperature: 0.4,
      max_tokens: 1200,
      messages: [{ role: "system", content: system }, ...turns],
      ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
      ...(json ? { response_format: { type: "json_object" } } : {}),
    },
  )) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content ?? "";
  if (!text.trim()) throw new Error("Groq вернул пустой ответ");
  return text;
}

const providers: Record<ProviderName, (i: GenerateInput) => Promise<string>> = { gemini, groq };

export function providerOrder(): ProviderName[] {
  const preferred: ProviderName = process.env.AI_PROVIDER === "groq" ? "groq" : "gemini";
  const other: ProviderName = preferred === "gemini" ? "groq" : "gemini";
  const hasKey = (p: ProviderName) =>
    Boolean(p === "gemini" ? process.env.GEMINI_API_KEY : process.env.GROQ_API_KEY);
  return [preferred, other].filter(hasKey);
}

/** Tries the preferred provider, then the other one. Returns null when none answered. */
export async function generate(
  input: GenerateInput,
): Promise<{ text: string; provider: ProviderName } | null> {
  for (const name of providerOrder()) {
    try {
      return { text: await providers[name](input), provider: name };
    } catch (e) {
      console.error(`AI provider ${name} failed:`, e instanceof Error ? e.message : e);
    }
  }
  return null;
}
