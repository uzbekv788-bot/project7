import { expect, test } from "@playwright/test";

test.describe("API /api/generate", () => {
  test.skip(({ isMobile }) => isMobile, "API checks run once");

  test("returns a post for valid input", async ({ request }) => {
    const res = await request.post("/api/generate", {
      data: { platform: "vk", topic: "Йога по утрам", tone: "inspiring", length: "short", lang: "ru" },
      headers: { "x-forwarded-for": "10.0.0.1" },
    });
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(typeof json.text).toBe("string");
    expect(json.text.length).toBeGreaterThan(0);
    expect(Array.isArray(json.hashtags)).toBe(true);
  });

  test("rejects invalid input", async ({ request }) => {
    const res = await request.post("/api/generate", {
      data: { platform: "vk", topic: "a" },
      headers: { "x-forwarded-for": "10.0.0.2" },
    });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toBe("validation");
  });

  test("rate limits bursts", async ({ request }) => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const res = await request.post("/api/generate", {
        data: { platform: "x", topic: "Burst test", tone: "friendly", length: "short" },
        headers: { "x-forwarded-for": "10.0.0.3" },
      });
      statuses.push(res.status());
    }
    expect(statuses).toContain(429);
  });
});

test.describe("API /api/image", () => {
  test.skip(({ isMobile }) => isMobile, "API checks run once");

  test("returns an image data URL", async ({ request }) => {
    const res = await request.post("/api/image", {
      data: { platform: "instagram", title: "Кофе", text: "Открытие кофейни" },
      headers: { "x-forwarded-for": "10.0.1.1" },
    });
    expect(res.status()).toBe(200);
    expect((await res.json()).image).toMatch(/^data:image\//);
  });

  test("rejects invalid input", async ({ request }) => {
    const res = await request.post("/api/image", {
      data: { platform: "instagram", text: "" },
      headers: { "x-forwarded-for": "10.0.1.2" },
    });
    expect(res.status()).toBe(400);
  });
});
