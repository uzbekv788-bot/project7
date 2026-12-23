import "server-only";
import type { Provider } from "../types";
import { AiError } from "./errors";
import type { Prompt } from "./prompt";

const env = (k: string) => process.env[k]?.trim() || undefined;

export const MODELS: Record<Provider, () => string> = {
  groq: () => env("GROQ_MODEL") ?? "openai/gpt-oss-120b",
  gemini: () => env("GEMINI_MODEL") ?? "gemini-3.1-flash-lite",
};
/**
 * Netlify fills in its own Gemini key and base URL when the owner has not set a key.
 * That key fails against Google directly and spends the owner's Netlify credits, so it does not count.
 */
const lentByNetlify = () => Boolean(env("GOOGLE_GEMINI_BASE_URL")) || env("GEMINI_API_KEY") === env("NETLIFY_AI_GATEWAY_KEY");
const keyFor = (p: Provider) => (p === "groq" ? env("GROQ_API_KEY") : lentByNetlify() ? undefined : env("GEMINI_API_KEY"));

export const isConfigured = (p: Provider) => Boolean(keyFor(p));

/** Uses the visitor's choice if it has a key, then the default, then whichever has one. */
export function resolveProvider(wanted?: Provider): Provider {
  if (wanted) {
    if (isConfigured(wanted)) return wanted;
    throw new AiError("not_configured", `The ${wanted === "groq" ? "Groq" : "Gemini"} key isn't set on the server.`, 503);
  }
  const preferred: Provider = env("AI_DEFAULT_PROVIDER") === "gemini" ? "gemini" : "groq";
  const found = [preferred, "groq" as const, "gemini" as const].find(isConfigured);
  if (!found) throw new AiError("not_configured", "No AI key is set on the server.", 503);
  return found;
}

interface CallOptions { schemaName: string; schema: object; temperature: number; maxTokens: number; signal: AbortSignal }

function retrySeconds(res: Response, body: string): number {
  const header = Number(res.headers.get("retry-after"));
  if (Number.isFinite(header) && header > 0) return Math.ceil(header);
  const hint = body.match(/(?:try again in|retryDelay"?:\s*"?)\s*(?:(\d+)m)?([\d.]+)s/i);
  return hint ? Math.ceil(Number(hint[1] ?? 0) * 60 + Number(hint[2])) : 20;
}

async function post(url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal, cache: "no-store" });
  } catch {
    if (signal.aborted) throw new AiError("timeout", "The AI took too long to answer.", 504);
    throw new AiError("provider_error", "The AI service couldn't be reached.", 502);
  }
  if (res.ok) {
    try { return await res.json(); }
    catch { throw signal.aborted ? new AiError("timeout", "The AI took too long to answer.", 504) : new AiError("provider_error", "The AI sent an unreadable reply.", 502); }
  }
  const text = await res.text().catch(() => "");
  // Log for the site owner; never pass provider text on to the browser.
  console.error(`[ai] ${new URL(url).host} ${res.status}: ${text.slice(0, 300)}`);
  if (res.status === 429) throw new AiError("rate_limited", "The AI provider's rate limit was reached.", 429, retrySeconds(res, text));
  if (res.status === 401 || res.status === 403 || /API_KEY_INVALID|API key not valid/i.test(text)) throw new AiError("bad_key", "The AI provider rejected the server's key.", 502);
  if (/json_validate_failed|does not match the expected schema/i.test(text)) throw new AiError("malformed", "The AI sent a malformed reply.", 502);
  if (res.status >= 500) throw new AiError("provider_busy", "The AI provider is overloaded.", 503, 5);
  throw new AiError("provider_error", "The AI provider refused the request.", 502);
}

type GroqReply = { choices?: { message?: { content?: string } }[] };
type GeminiReply = { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };

/** Models occasionally break their own output schema. One fresh attempt nearly always fixes it. */
export async function callModel(provider: Provider, prompt: Prompt, o: CallOptions): Promise<unknown> {
  try { return await callOnce(provider, prompt, o); }
  catch (e) {
    if (e instanceof AiError && e.code === "malformed") return callOnce(provider, prompt, o);
    throw e;
  }
}

async function callOnce(provider: Provider, prompt: Prompt, o: CallOptions): Promise<unknown> {
  const model = MODELS[provider]();
  const key = keyFor(provider)!;
  let text: string | undefined;

  if (provider === "groq") {
    const data = (await post("https://api.groq.com/openai/v1/chat/completions", { Authorization: `Bearer ${key}` }, {
      model,
      messages: [{ role: "system", content: prompt.system }, { role: "user", content: prompt.user }],
      temperature: o.temperature,
      max_completion_tokens: o.maxTokens,
      ...(model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
      response_format: { type: "json_schema", json_schema: { name: o.schemaName, strict: true, schema: o.schema } },
    }, o.signal)) as GroqReply;
    text = data.choices?.[0]?.message?.content;
  } else {
    const data = (await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { "x-goog-api-key": key }, {
      systemInstruction: { parts: [{ text: prompt.system }] },
      contents: [{ role: "user", parts: [{ text: prompt.user }] }],
      generationConfig: { temperature: o.temperature, maxOutputTokens: o.maxTokens, responseMimeType: "application/json", responseJsonSchema: o.schema },
    }, o.signal)) as GeminiReply;
    text = data.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("");
  }

  try { return JSON.parse(text ?? ""); }
  catch { throw new AiError("malformed", "The AI sent a malformed reply.", 502); }
}
