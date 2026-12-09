import { expect, test } from "@playwright/test";

test.describe("projects dashboard", () => {
  test("empty state → example deck → rename, duplicate, search, delete with undo, history", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Здесь появятся ваши презентации" })).toBeVisible();

    await page.getByRole("button", { name: "Открыть пример" }).click();
    await expect(page).toHaveURL(/\/p\/deck_/);
    await expect(page.getByTestId("deck-title")).toHaveText("Стратегия роста 2027");
    await page.getByRole("link", { name: "Проекты" }).click();

    const cards = page.getByTestId("project-card");
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText("16 слайдов");

    // Rename via menu
    await page.getByRole("button", { name: /Действия с/ }).click();
    await page.getByRole("menuitem", { name: /Переименовать/ }).click();
    const input = page.getByRole("textbox", { name: "Название презентации" });
    await input.fill("Итоги года");
    await input.press("Enter");
    await expect(cards.first().getByRole("heading")).toHaveText("Итоги года");

    // Duplicate
    await page
      .getByRole("button", { name: /Действия с/ })
      .first()
      .click();
    await page.getByRole("menuitem", { name: "Дублировать" }).click();
    await expect(cards).toHaveCount(2);
    await expect(page.getByRole("heading", { name: "Итоги года (копия)" })).toBeVisible();

    // Persistence
    await page.reload();
    await expect(cards).toHaveCount(2);

    // No horizontal overflow with a populated toolbar (regression: sort select was full-width)
    const toolbarOverflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(toolbarOverflow).toBeLessThanOrEqual(0);

    // Search
    await page.getByRole("searchbox", { name: "Поиск презентаций" }).fill("копия");
    await expect(cards).toHaveCount(1);
    await page.getByRole("searchbox", { name: "Поиск презентаций" }).fill("");

    // Delete with confirmation and undo
    await page.getByRole("button", { name: "Действия с «Итоги года (копия)»" }).click();
    await page.getByRole("menuitem", { name: "Удалить" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Удалить" }).click();
    await expect(cards).toHaveCount(1);
    await page.getByRole("status").getByRole("button", { name: "Отменить" }).click();
    await expect(cards).toHaveCount(2);

    // History
    await page.getByRole("button", { name: "Действия с «Итоги года»" }).click();
    await page.getByRole("menuitem", { name: "История версий" }).click();
    const dialog = page.getByRole("dialog", { name: "История версий" });
    await expect(dialog.getByRole("button", { name: /Создано/ })).toBeVisible();
    await dialog.getByRole("button", { name: "Восстановить эту версию" }).click();
    await expect(page.getByText("Версия восстановлена")).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });
});
