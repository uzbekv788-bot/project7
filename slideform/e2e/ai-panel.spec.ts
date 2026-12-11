import { expect, test } from "@playwright/test";

test.describe("AI command panel (mock)", () => {
  test.skip(
    ({ isMobile, hasTouch }) => isMobile || hasTouch,
    "editor panels are desktop-only until stage 6.10",
  );

  test.beforeEach(async ({ page }) => {
    await page.goto("/new");
    await page.locator("#prompt").fill("Итоги квартала: выручка, клиенты и команда");
    await page.getByRole("button", { name: "Создать презентацию" }).click();
    await expect(page).toHaveURL(/\/p\/deck_/, { timeout: 30_000 });
    await page.getByRole("tab", { name: "AI" }).click();
  });

  test("runs a slide command, shows the summary and records it in history", async ({ page }) => {
    await page.getByRole("radio", { name: "Слайд" }).click();
    await page.getByLabel("Команда").fill("сократи текст слайда");
    await page.getByLabel("Команда").press("Control+Enter");
    await expect(page.getByText("Изменено объектов: 1")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Применится одним шагом")).toBeVisible();
    await expect(page.getByRole("button", { name: "сократи текст слайда" })).toBeVisible();
  });

  test("a deck-level quick command reports the scope of the change", async ({ page }) => {
    await page.getByRole("radio", { name: "Колода" }).click();
    await page.getByRole("button", { name: "Добавить слайд" }).click();
    await expect(page.getByText("Изменено объектов: 1")).toBeVisible({ timeout: 15_000 });
  });

  test("block scope needs a selected text block", async ({ page }) => {
    await page.getByRole("radio", { name: "Блок" }).click();
    await expect(page.getByText("Выделите текстовый блок на слайде.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Выполнить" })).toBeDisabled();
  });

  test("applying an AI result is one undoable step", async ({ page }) => {
    const thumbs = page.locator("[data-thumb]");
    const before = await thumbs.count();
    await page.getByRole("radio", { name: "Колода" }).click();
    await page.getByRole("button", { name: "Добавить слайд" }).click();
    await expect(page.getByText("Изменено объектов: 1")).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Применить" }).click();
    await expect(thumbs).toHaveCount(before + 1);
    await page.getByRole("button", { name: "Отменить" }).click();
    await expect(thumbs).toHaveCount(before);
  });
});
