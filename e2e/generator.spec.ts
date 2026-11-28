import { expect, test, type Page } from "@playwright/test";

async function completeWizard(page: Page, topic = "Открытие кофейни в центре города") {
  await page.getByTestId("platform-telegram").click();
  await page.getByTestId("next-btn").click();
  await page.getByTestId("topic-input").fill(topic);
  await page.getByTestId("next-btn").click();
  await page.getByTestId("tone-expert").click();
  await page.getByTestId("length-short").click();
  await page.getByTestId("next-btn").click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("hero and generator render", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Посты для соцсетей");
  await expect(page.getByTestId("wizard")).toBeVisible();
  await expect(page.getByTestId("history-panel")).toContainText("Здесь появятся ваши посты");
});

test("full wizard flow generates a post with preview", async ({ page }) => {
  await completeWizard(page);
  await expect(page.getByTestId("post-text")).toContainText("Открытие кофейни", { timeout: 10_000 });
  await expect(page.getByTestId("post-hashtags")).toContainText("#smm");
  await expect(page.getByTestId("post-preview")).toContainText("Telegram");
  await expect(page.getByTestId("char-count")).toContainText("/4096");
  await expect(page.getByTestId("history-item")).toHaveCount(1);
});

test("topic validation blocks the next step", async ({ page }) => {
  await page.getByTestId("next-btn").click();
  await page.getByTestId("topic-input").fill("a");
  await page.getByTestId("next-btn").click();
  await expect(page.locator("#topic-error")).toContainText("хотя бы в 3 символа");
  await expect(page.getByTestId("topic-input")).toBeVisible();
});

test("options are sent to the API", async ({ page }) => {
  let body: Record<string, unknown> = {};
  await page.route("**/api/generate", async (route) => {
    body = route.request().postDataJSON();
    await route.continue();
  });
  await page.getByTestId("platform-x").click();
  await page.getByTestId("next-btn").click();
  await page.getByTestId("topic-input").fill("Release notes");
  await page.getByTestId("next-btn").click();
  await page.getByTestId("tone-humor").click();
  await page.getByTestId("opt-emoji").click();
  await page.getByTestId("opt-hashtags").click();
  await page.getByTestId("next-btn").click();
  await expect(page.getByTestId("post-text")).toBeVisible();
  expect(body).toMatchObject({ platform: "x", tone: "humor", emoji: false, hashtags: false, lang: "ru" });
  await expect(page.getByTestId("post-hashtags")).toHaveCount(0);
});

test("edit, copy, restart", async ({ page, context, browserName }) => {
  if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await completeWizard(page);
  await expect(page.getByTestId("post-hashtags")).toBeVisible();
  await page.getByTestId("edit-btn").click();
  await page.getByTestId("edit-area").fill("Мой отредактированный пост");
  await page.getByTestId("save-btn").click();
  await expect(page.getByTestId("post-text")).toHaveText("Мой отредактированный пост");
  await page.getByTestId("copy-btn").click();
  await expect(page.getByTestId("copy-btn")).toContainText("Скопировано");
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain("Мой отредактированный пост");
  await page.getByTestId("restart-btn").click();
  await expect(page.getByTestId("platform-instagram")).toBeVisible();
  await expect(page.getByTestId("history-item").first()).toContainText("Мой отредактированный пост");
});

test("history persists after reload and can be reopened and deleted", async ({ page }) => {
  await completeWizard(page, "Пост для истории");
  await expect(page.getByTestId("post-hashtags")).toBeVisible();
  await page.reload();
  const item = page.getByTestId("history-item");
  await expect(item).toHaveCount(1);
  await item.getByRole("button", { name: /Открыть/ }).click();
  await expect(page.getByTestId("post-text")).toContainText("Пост для истории");
  await item.getByRole("button", { name: /Удалить/ }).click();
  await expect(page.getByTestId("history-item")).toHaveCount(0);
});

test("shows API errors", async ({ page }) => {
  await page.route("**/api/generate", (route) =>
    route.fulfill({ status: 429, contentType: "application/json", body: '{"error":"rate_limited"}' }),
  );
  await completeWizard(page);
  await expect(page.getByTestId("result-error")).toContainText("Слишком много запросов");
});

test("language switch translates UI and request", async ({ page }) => {
  await page.getByTestId("lang-toggle").click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Social media posts");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Social media posts");
});

test("theme toggle persists", async ({ page }) => {
  const html = page.locator("html");
  const initial = await html.getAttribute("data-theme");
  await page.getByTestId("theme-toggle").click();
  const flipped = initial === "dark" ? "light" : "dark";
  await expect(html).toHaveAttribute("data-theme", flipped);
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", flipped);
});

test("no horizontal overflow", async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
