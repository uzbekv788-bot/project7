import { expect, test } from "@playwright/test";

type Ev = { event: string; data: Record<string, unknown> & { index?: number; count?: number } };

function parseSSE(body: string): Ev[] {
  return body
    .split("\n\n")
    .filter((b) => b.trim())
    .map((block) => {
      const event = /^event: (.+)$/m.exec(block)?.[1] ?? "message";
      const data = /^data: (.+)$/m.exec(block)?.[1] ?? "{}";
      return { event, data: JSON.parse(data) };
    });
}

const BASE = {
  source: {
    kind: "text",
    text: "Первая фраза про рост выручки. Вторая фраза про клиентов. Третья про команду.",
  },
  mode: "preserve",
  slideCount: 5,
  styleId: "editorial",
  language: "ru",
  provider: "auto",
};

test.describe("AI route handlers (mock)", () => {
  // Route contract is identical on every viewport: run once, on desktop.
  test.skip(({ isMobile, hasTouch }) => isMobile || hasTouch, "API contract is viewport-independent");

  test("GET /api/providers reports mock mode and fallback chains", async ({ request }) => {
    const res = await request.get("/api/providers");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.mock).toBe(true);
    expect(body.fallbackChain.generate[0]).toBe("gemini");
    expect(body.fallbackChain.edit[0]).toBe("groq");
  });

  test("POST /api/generate streams meta, outline, slides and done in order", async ({ request }) => {
    const res = await request.post("/api/generate", { data: BASE });
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/event-stream");
    const events = parseSSE(await res.text());
    expect(events.map((e) => e.event)).toEqual([
      "meta",
      "outline",
      ...Array.from({ length: 5 }, () => "slide"),
      "done",
    ]);
    const slides = events.filter((e) => e.event === "slide").map((e) => e.data.index as number);
    expect(slides).toEqual([0, 1, 2, 3, 4]);
    expect(events.at(-1)!.data.count).toBe(5);
  });

  test("POST /api/generate rejects an out-of-range slide count", async ({ request }) => {
    const res = await request.post("/api/generate", { data: { ...BASE, slideCount: 25 } });
    expect(res.status()).toBe(400);
  });

  test("POST /api/edit returns validated ops for a slide command", async ({ request }) => {
    const res = await request.post("/api/edit", {
      data: {
        scope: "slide",
        command: "сократи",
        targetIds: ["s1"],
        language: "ru",
        provider: "groq",
        deck: {
          slides: [
            {
              id: "s1",
              layoutId: "title-body",
              content: { title: "T", bullets: ["Длинный пункт для сокращения в тесте"] },
              textElements: [],
            },
          ],
        },
      },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.ops[0].op).toBe("replace_slide_content");
    expect(body.meta).toMatchObject({ provider: "groq", fallbackFrom: [] });
  });

  test("POST /api/style returns a palette spec from a prompt", async ({ request }) => {
    const res = await request.post("/api/style", { data: { prompt: "тёмный стиль", language: "ru" } });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.style.baseStyleId).toBe("noir");
    expect(body.style.palette.bg).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
