import { expect, test } from "@playwright/test";

test.describe("landing", () => {
  test("hero video plays; work order fills in when scrolled into view", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Ремонт авто");
    await expect(page.getByTestId("hero-video")).toHaveAttribute("poster", /hero-poster\.jpg/);
    const order = page.getByTestId("work-order");
    await order.scrollIntoViewIfNeeded();
    await expect(order.getByTestId("work-order-status")).toHaveText("Готово к выдаче", {
      timeout: 8000,
    });
    await expect(order).toContainText(/550\s000/);
    await expect(order.getByLabel(/Госномер 01 A 777 AA/)).toBeVisible();
  });

  test("price list shows sums and filters by category", async ({ page }) => {
    await page.goto("/");
    const list = page.getByTestId("price-list");
    await expect(list.locator("li")).toHaveCount(16);
    await expect(list).toContainText(/от\s120\s000\sсум/);
    await page.getByRole("tab", { name: "ГБО" }).click();
    await expect(list.locator("li")).toHaveCount(2);
    await expect(list).toContainText(/6\s500\s000\sсум/);
    await page.getByRole("tab", { name: "Все" }).click();
    await expect(list.locator("li")).toHaveCount(16);
  });

  test("contacts use the +998 format", async ({ page }) => {
    await page.goto("/");
    const contacts = page.locator("#contacts");
    await expect(contacts).toContainText("+998 71 200-45-45");
    await expect(contacts.getByRole("link", { name: "+998 71 200-45-45" })).toHaveAttribute(
      "href",
      "tel:+998712004545",
    );
  });

  test("chat launcher stays fixed in the bottom right corner", async ({ page }) => {
    await page.goto("/");
    const launcher = page.getByTestId("chat-launcher");
    const viewport = page.viewportSize()!;
    const before = await launcher.boundingBox();
    await page.mouse.wheel(0, 2500);
    await page.waitForTimeout(300);
    const after = await launcher.boundingBox();
    expect(after!.y).toBeCloseTo(before!.y, 0);
    expect(after!.x + after!.width).toBeGreaterThan(viewport.width - 40);
    expect(after!.y + after!.height).toBeGreaterThan(viewport.height - 40);
  });
});
