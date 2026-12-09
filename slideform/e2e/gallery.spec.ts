import { expect, test } from "@playwright/test";

const STYLES = ["Editorial", "Swiss", "Noir", "Atelier", "Data"];

test.describe("layout gallery", () => {
  test("all layouts in all styles render without text overflow (normal and stress text)", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "heavy check runs once");
    await page.goto("/dev/gallery");
    for (const stress of [false, true]) {
      if (stress) await page.getByLabel("Длинный текст (стресс-тест)").click();
      for (const s of STYLES) {
        await page.getByRole("radio", { name: s }).click();
        await expect(page.locator("figure[data-layout]")).toHaveCount(16);
        await expect(page.locator(".slide-canvas").first()).toBeVisible();
        expect(await page.locator("[data-overflow]").count(), `${s} stress=${stress}`).toBe(0);
        await expect(page.locator("figure[data-layout]", { hasText: "переполнение" })).toHaveCount(0);
      }
    }
  });

  test("demo deck renders and the page has no horizontal scroll", async ({ page }) => {
    await page.goto("/dev/gallery");
    await page.getByRole("tab", { name: "Демо-колода" }).click();
    await expect(page.getByTestId("demo-deck").locator(".slide-canvas")).toHaveCount(16);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });
});
