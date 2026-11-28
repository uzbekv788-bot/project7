import { expect, test } from "@playwright/test";

test("own text mode turns a draft into a post", async ({ page }) => {
  let body: Record<string, unknown> = {};
  await page.route("**/api/generate", async (route) => {
    body = route.request().postDataJSON();
    await route.continue();
  });
  await page.goto("/");
  await page.getByTestId("next-btn").click();
  await page.getByTestId("mode-text").click();
  await page.getByTestId("next-btn").click();
  await expect(page.locator("#sourceText-error")).toContainText("пару слов");
  await page.getByTestId("source-input").fill("Сегодня мы открыли вторую студию йоги на Чиланзаре");
  await page.getByTestId("next-btn").click();
  await page.getByTestId("next-btn").click();
  await expect(page.getByTestId("post-text")).toContainText("вторую студию");
  expect(body).toMatchObject({
    mode: "text",
    sourceText: "Сегодня мы открыли вторую студию йоги на Чиланзаре",
  });
});

test("microphone fills the field via Web Speech API in Russian", async ({ page }) => {
  await page.addInitScript(() => {
    class FakeRecognition {
      lang = "";
      continuous = false;
      interimResults = false;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        (window as unknown as { __speechLang: string }).__speechLang = this.lang;
        setTimeout(() => {
          this.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: "скидки на" } }] });
        }, 50);
        setTimeout(() => {
          this.onresult?.({
            resultIndex: 0,
            results: [{ isFinal: true, 0: { transcript: "скидки на кофе" } }],
          });
        }, 150);
      }
      stop() {
        setTimeout(() => this.onend?.(), 10);
      }
      abort() {}
    }
    for (const name of ["SpeechRecognition", "webkitSpeechRecognition"]) {
      Object.defineProperty(window, name, { value: FakeRecognition, configurable: true, writable: true });
    }
  });
  await page.goto("/");
  await page.getByTestId("next-btn").click();
  await page.getByTestId("topic-input").fill("Открытие кофейни,");
  await page.getByTestId("mic-btn").click();
  await expect(page.getByTestId("mic-status")).toBeVisible();
  await expect(page.getByTestId("topic-input")).toHaveValue("Открытие кофейни, скидки на кофе");
  expect(await page.evaluate(() => (window as unknown as { __speechLang: string }).__speechLang)).toBe(
    "ru-RU",
  );
  await page.getByTestId("mic-btn").click();
  await expect(page.getByTestId("mic-status")).toHaveCount(0);
});

test("mic button is hidden when the browser has no speech recognition", async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  });
  await page.goto("/");
  await page.getByTestId("next-btn").click();
  await expect(page.getByTestId("topic-input")).toBeVisible();
  await expect(page.getByTestId("mic-btn")).toHaveCount(0);
});

test("generates a photo for the post, regenerates it and keeps it in history", async ({ page }) => {
  let imageCalls = 0;
  await page.route("**/api/image", async (route) => {
    imageCalls++;
    await route.continue();
  });
  await page.goto("/");
  await page.getByTestId("platform-tiktok").click();
  await page.getByTestId("next-btn").click();
  await page.getByTestId("topic-input").fill("Утренняя пробежка в парке");
  await page.getByTestId("next-btn").click();
  await expect(page.getByTestId("opt-image")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("next-btn").click();
  await expect(page.getByTestId("post-image")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("download-image-btn")).toHaveAttribute("download", /smm-spark-tiktok/);
  await page.getByTestId("regenerate-image-btn").click();
  await expect(page.getByTestId("post-image")).toBeVisible();
  expect(imageCalls).toBe(2);
  await expect(page.getByTestId("history-thumb")).toHaveCount(1);
  await page.reload();
  await page
    .getByTestId("history-item")
    .getByRole("button", { name: /Открыть/ })
    .click();
  await expect(page.getByTestId("post-image")).toBeVisible();
});

test("photo can be turned off", async ({ page }) => {
  let imageCalls = 0;
  await page.route("**/api/image", (route) => {
    imageCalls++;
    return route.continue();
  });
  await page.goto("/");
  await page.getByTestId("platform-telegram").click();
  await page.getByTestId("next-btn").click();
  await page.getByTestId("topic-input").fill("Новости канала");
  await page.getByTestId("next-btn").click();
  await page.getByTestId("opt-image").click();
  await page.getByTestId("next-btn").click();
  await expect(page.getByTestId("post-hashtags")).toBeVisible();
  await expect(page.getByTestId("post-image")).toHaveCount(0);
  expect(imageCalls).toBe(0);
});

test("without Gemini photo quota draws an AI cover instead", async ({ page }) => {
  await page.route("**/api/image", (route) =>
    route.fulfill({ status: 429, contentType: "application/json", body: '{"error":"image_quota"}' }),
  );
  await page.goto("/");
  await page.getByTestId("next-btn").click();
  await page.getByTestId("topic-input").fill("Открытие кофейни");
  await page.getByTestId("next-btn").click();
  await page.getByTestId("next-btn").click();
  await expect(page.getByTestId("post-image")).toBeVisible();
  await expect(page.getByTestId("post-image")).toHaveAttribute("src", /^data:image\/png;base64,/);
  await expect(page.getByTestId("image-note")).toContainText("AI-обложку");
  await expect(page.getByTestId("image-error")).toHaveCount(0);
  await expect(page.getByTestId("history-thumb")).toHaveCount(1);
});

test("shows a clear message when Gemini is overloaded", async ({ page }) => {
  await page.route("**/api/generate", (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"busy"}' }),
  );
  await page.goto("/");
  await page.getByTestId("next-btn").click();
  await page.getByTestId("topic-input").fill("Открытие кофейни");
  await page.getByTestId("next-btn").click();
  await page.getByTestId("next-btn").click();
  await expect(page.getByTestId("result-error")).toContainText("перегружен");
});
