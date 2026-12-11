/** Minimal SSE parser for the generate stream (SPEC 9.3). Pure: no DOM or fetch. */

export type SSEMessage = { event: string; data: unknown };

/** Splits complete events off the buffer; returns the unparsed remainder. */
export function parseSSEBuffer(buffer: string): { messages: SSEMessage[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const parts = normalized.split("\n\n");
  const rest = parts.pop() ?? "";
  const messages: SSEMessage[] = [];
  for (const block of parts) {
    if (!block.trim()) continue;
    let event = "message";
    const data: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith(":")) continue;
      const idx = line.indexOf(":");
      const field = idx === -1 ? line : line.slice(0, idx);
      const value = idx === -1 ? "" : line.slice(idx + 1).replace(/^ /, "");
      if (field === "event") event = value;
      else if (field === "data") data.push(value);
    }
    if (data.length === 0) continue;
    try {
      messages.push({ event, data: JSON.parse(data.join("\n")) });
    } catch {
      messages.push({ event: "error", data: { message: "Некорректное событие потока", retryable: true } });
    }
  }
  return { messages, rest };
}

/** Reads a fetch body as SSE and calls onMessage for every event, in order. */
export async function readSSE(
  body: ReadableStream<Uint8Array>,
  onMessage: (m: SSEMessage) => void,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const { messages, rest } = parseSSEBuffer(buffer);
    buffer = rest;
    for (const m of messages) onMessage(m);
  }
  buffer += decoder.decode();
  const tail = parseSSEBuffer(buffer + "\n\n");
  for (const m of tail.messages) onMessage(m);
}
