import { expect, test } from "@playwright/test";

test.describe("app shell and design system", () => {
  test("home renders with header and no horizontal overflow", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Презентации" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });

  test("theme toggle switches and persists", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("radio", { name: "Тёмная" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("radio", { name: "Светлая" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("component showcase: fonts load, dialog, menu and toast work", async ({ page }) => {
    await page.goto("/dev/ui");
    await expect(page.getByRole("heading", { name: "Дизайн-система" })).toBeVisible();

    const fontsOk = await page.evaluate(async () => {
      await document.fonts.ready;
      const families = [
        "Inter",
        "Inter Tight",
        "Lora",
        "Unbounded",
        "Manrope",
        "Alegreya",
        "Alegreya Sans",
        "IBM Plex Sans",
        "IBM Plex Mono",
      ];
      await Promise.all(families.map((f) => document.fonts.load(`16px "${f}"`, "Ж")));
      return families.filter((f) => !document.fonts.check(`16px "${f}"`, "Ж"));
    });
    expect(fontsOk).toEqual([]);

    await page.getByRole("button", { name: "Открыть диалог" }).click();
    const dialog = page.getByRole("dialog", { name: "Переименовать презентацию" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await page.getByRole("button", { name: "Действия" }).click();
    await expect(page.getByRole("menuitem", { name: /Переименовать/ })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Toast с отменой" }).click();
    await page.getByRole("status").getByRole("button", { name: "Отменить" }).click();
    await expect(page.getByText("Восстановлено")).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });
});
