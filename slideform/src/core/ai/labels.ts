export const PROVIDER_NAME: Record<string, string> = { gemini: "Gemini", groq: "Groq", mock: "Mock" };

/** Toast text for a fallback, or null when the first choice answered (SPEC 9.2). */
export function fallbackMessage(meta: {
  provider: string;
  fallbackFrom: string[];
}): { title: string; description: string } | null {
  if (meta.fallbackFrom.length === 0) return null;
  const from = meta.fallbackFrom.map((p) => PROVIDER_NAME[p] ?? p).join(", ");
  const to = PROVIDER_NAME[meta.provider] ?? meta.provider;
  return {
    title: `${from} недоступен, ответил ${to}`,
    description: "Запасной провайдер подключён автоматически.",
  };
}
