import { expect, test } from "@playwright/test";

test.describe("creation flow (mock provider)", () => {
  test("submit is disabled until the prompt is long enough", async ({ page }) => {
    await page.goto("/new");
    const submit = page.getByRole("button", { name: "Создать презентацию" });
    await expect(submit).toBeDisabled();
    await page.locator("#prompt").fill("ab");
    await expect(submit).toBeDisabled();
    await page.locator("#prompt").fill("Итоги квартала для совета директоров");
    await expect(submit).toBeEnabled();
  });

  test("streams slides and opens the saved deck in the editor", async ({ page }) => {
    await page.goto("/new");
    await page.locator("#prompt").fill("Итоги квартала: выручка, клиенты и команда");
    await page.getByRole("button", { name: "Создать презентацию" }).click();
    await expect(page).toHaveURL(/\/new\/run$/);
    await expect(page.getByRole("list", { name: "Слайды" }).locator("li")).toHaveCount(8);
    await expect(page.getByText("Презентация готова")).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/p\/deck_/, { timeout: 30_000 });
  });

  test("file tab explains that DOCX/PDF/PPTX import is not available yet", async ({ page }) => {
    await page.goto("/new");
    await page.getByRole("tab", { name: "Файл" }).click();
    await page.locator('input[type="file"]').setInputFiles({
      name: "report.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4"),
    });
    await expect(page.getByRole("status")).toContainText("этапе 9");
  });
});

test.describe("model choice and fallback", () => {
  test("when Gemini fails, Groq answers and a toast says so", async ({ page }) => {
    await page.route("**/api/generate", (route) =>
      route.continue({ headers: { ...route.request().headers(), "x-mock-fail": "gemini" } }),
    );
    await page.goto("/new");
    await page.locator("#prompt").fill("Итоги квартала: выручка, клиенты и команда");
    await page.getByRole("button", { name: "Создать презентацию" }).click();
    await expect(page.getByText("Gemini недоступен, ответил Groq")).toBeVisible({ timeout: 15_000 });
  });

  test("the topbar model choice and fallback switch persist across reloads", async ({
    page,
    isMobile,
    hasTouch,
  }) => {
    test.skip(isMobile || hasTouch, "topbar model control is shown from 1024 px");
    await page.goto("/new");
    await page.locator("#prompt").fill("Короткая тема для проверки настроек модели");
    await page.getByRole("button", { name: "Создать презентацию" }).click();
    await expect(page).toHaveURL(/\/p\/deck_/, { timeout: 30_000 });
    await page.getByRole("radio", { name: "Groq" }).click();
    await page.getByRole("switch", { name: "Запасной провайдер" }).click();
    await page.reload();
    await expect(page.getByRole("radio", { name: "Groq" })).toBeChecked();
    await expect(page.getByRole("switch", { name: "Запасной провайдер" })).not.toBeChecked();
  });
});
