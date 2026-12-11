import { describe, expect, it } from "vitest";
import { parseSSEBuffer, readSSE } from "@/core/ai/sse";

describe("parseSSEBuffer", () => {
  it("parses complete events and keeps the incomplete tail", () => {
    const { messages, rest } = parseSSEBuffer(
      'event: meta\ndata: {"a":1}\n\nevent: slide\ndata: {"index":0}\n\nevent: sl',
    );
    expect(messages).toEqual([
      { event: "meta", data: { a: 1 } },
      { event: "slide", data: { index: 0 } },
    ]);
    expect(rest).toBe("event: sl");
  });

  it("handles CRLF and comment lines", () => {
    const { messages } = parseSSEBuffer(': ping\r\nevent: done\r\ndata: {"count":2}\r\n\r\n');
    expect(messages).toEqual([{ event: "done", data: { count: 2 } }]);
  });

  it("turns malformed JSON into an error event instead of throwing", () => {
    const { messages } = parseSSEBuffer("event: slide\ndata: {oops\n\n");
    expect(messages[0]!.event).toBe("error");
  });
});

describe("readSSE", () => {
  it("reads chunks split in the middle of an event", async () => {
    const enc = new TextEncoder();
    const chunks = ['event: outline\ndata: {"n":', "1}\n\nevent: done\ndata: {}\n\n"];
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        for (const ch of chunks) c.enqueue(enc.encode(ch));
        c.close();
      },
    });
    const got: string[] = [];
    await readSSE(body, (m) => got.push(m.event));
    expect(got).toEqual(["outline", "done"]);
  });
});
