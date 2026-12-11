import { expect, test, type Page } from "@playwright/test";

async function openEditor(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Открыть пример" }).click();
  await expect(page).toHaveURL(/\/p\/deck_/);
  await expect(page.locator("[data-canvas]")).toBeVisible();
}

const box = async (page: Page, sel: string) => {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Error(`no box for ${sel}`);
  return b;
};

test.describe("editor", () => {
  test.beforeEach(async ({}, info) => {
    test.skip(info.project.name !== "desktop", "editor is desktop-only (≥1024 px)");
  });

  test("select, nudge with arrows, undo in one step", async ({ page }) => {
    await openEditor(page);
    const title = page.locator('[data-canvas] [data-el][data-role="title"]').first();
    await title.click();
    await expect(page.locator("[data-selected]").first()).toBeVisible();

    const before = await box(page, "[data-selected]");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(50);
    const moved = await box(page, "[data-selected]");
    const canvas = await box(page, "[data-canvas]");
    const scale = canvas.width / 1920;
    expect(moved.x - before.x).toBeCloseTo(8 * scale, 0); // two nudges of 4 logical units

    await page.keyboard.press("Control+z");
    await page.waitForTimeout(50);
    const back = await box(page, "[data-selected]");
    expect(Math.abs(back.x - before.x)).toBeLessThan(1);
  });

  test("layout change re-flows content and can be undone", async ({ page }) => {
    await openEditor(page);
    await page.getByRole("tab", { name: "Макет" }).click();
    await page.getByRole("button", { name: /Две колонки/ }).click();
    await expect(page.getByRole("button", { name: /Две колонки/ })).toHaveAttribute("aria-pressed", "true");
    await page.locator("[data-canvas]").click({ position: { x: 5, y: 5 } }); // focus canvas
    await page.keyboard.press("Control+z");
    await expect(page.getByRole("button", { name: /Две колонки/ })).toHaveAttribute("aria-pressed", "false");
  });

  test("inline edit commits, saves, survives reload", async ({ page }) => {
    await openEditor(page);
    const title = page.locator('[data-canvas] [data-el][data-role="title"]').first();
    await title.dblclick();
    const editor = page.getByTestId("inline-editor");
    await expect(editor).toBeVisible();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("Новый заголовок теста");
    await page.keyboard.press("Escape");
    // Text is laid out per line, so check the element as a whole.
    const titleEl = page.locator('[data-canvas] [data-el][data-role="title"]').first();
    await expect(titleEl).toHaveText(/Новый\s*заголовок\s*теста/);
    // Autosave: the indicator goes dirty, then saved once the write has finished.
    // Exact match: "Не сохранено" contains "сохранено" as a substring.
    await expect(page.getByRole("status").filter({ hasText: /^Не сохранено$/ })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: /^Сохранено$/ })).toBeVisible({ timeout: 5000 });

    await page.reload();
    await expect(page.locator('[data-canvas] [data-el][data-role="title"]').first()).toHaveText(
      /Новый\s*заголовок\s*теста/,
    );
  });

  test("delete element and undo; add slide from menu; slide count", async ({ page }) => {
    await openEditor(page);
    const list = page.getByRole("list", { name: "Слайды" });
    await expect(list.getByRole("listitem")).toHaveCount(16);

    await page.locator('[data-canvas] [data-el][data-role="footer"]').first().click();
    await page.keyboard.press("Delete");
    await expect(page.locator('[data-canvas] [data-el][data-role="footer"]')).toHaveCount(0);
    await page.keyboard.press("Control+z");
    await expect(page.locator('[data-canvas] [data-el][data-role="footer"]').first()).toBeVisible();

    await page.getByRole("button", { name: "Слайд", exact: true }).click();
    await page.getByRole("menuitem", { name: "Заголовок и текст" }).click();
    await expect(list.getByRole("listitem")).toHaveCount(17);
  });

  test("insert table and edit a cell in the data grid", async ({ page }) => {
    await openEditor(page);
    await page.getByRole("button", { name: "Вставить" }).click();
    await page.getByRole("menuitem", { name: "Таблица" }).click();
    const cell = page.getByRole("textbox", { name: "Ячейка 2:1" });
    await expect(cell).toBeVisible();
    await cell.fill("Выручка");
    await expect(page.locator("[data-canvas]")).toContainText("Выручка");
  });

  test("drag with the mouse moves the element; a handle resizes it; undo restores", async ({ page }) => {
    await openEditor(page);
    const title = page.locator('[data-canvas] [data-el][data-role="title"]').first();
    await title.click();
    const b0 = await box(page, "[data-selected]");
    await page.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2);
    await page.mouse.down();
    await page.mouse.move(b0.x + b0.width / 2 + 40, b0.y + b0.height / 2 + 20, { steps: 6 });
    await page.mouse.up();
    const b1 = await box(page, "[data-selected]");
    expect(b1.x - b0.x).toBeGreaterThan(20);
    expect(b1.y - b0.y).toBeGreaterThan(8);

    // Resize from the south-east handle.
    const h = await box(page, '[data-handle="se"]');
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(h.x + h.width / 2 + 30, h.y + h.height / 2, { steps: 4 });
    await page.mouse.up();
    const b2 = await box(page, "[data-selected]");
    expect(b2.width).toBeGreaterThan(b1.width + 10);

    await page.locator("body").click({ position: { x: 5, y: 5 } });
    await page.locator("[data-canvas]").click({ position: { x: 5, y: 5 } });
    await page.keyboard.press("Control+z"); // resize
    await page.keyboard.press("Control+z"); // move
    const b3 = await box(page, '[data-canvas] [data-el][data-role="title"]');
    expect(Math.abs(b3.x - b0.x)).toBeLessThan(2);
  });

  test("style change re-lays out the deck and keeps the deck usable", async ({ page }) => {
    await openEditor(page);
    await page.getByRole("tab", { name: "Стиль" }).click();
    await page.getByRole("button", { name: /Noir/ }).click();
    await expect(page.getByRole("button", { name: /Noir/ })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("tab", { name: "Свойства" }).click();
    await expect(page.locator("[data-canvas]")).toBeVisible();
    await page.getByRole("button", { name: "Отменить" }).click();
    await page.getByRole("tab", { name: "Стиль" }).click();
    await expect(page.getByRole("button", { name: /Editorial/ })).toHaveAttribute("aria-pressed", "true");
  });

  test("copy and paste duplicates an element; an image file is inserted as an asset", async ({ page }) => {
    await openEditor(page);
    const titles = page.locator('[data-canvas] [data-el][data-role="title"]');
    const before = await titles.count();
    await page.locator('[data-canvas] [data-el][data-role="title"]').first().click();
    await page.keyboard.press("Control+c");
    await page.keyboard.press("Control+v");
    await expect(titles).toHaveCount(before + 1);
    await page.keyboard.press("Control+z");
    await expect(titles).toHaveCount(before);

    // 1×1 PNG
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
      "base64",
    );
    await page.locator('input[type="file"][aria-label="Выбрать изображение"]').setInputFiles({
      name: "pixel.png",
      mimeType: "image/png",
      buffer: png,
    });
    await expect(page.locator('[data-canvas] [role="img"][data-el]').last()).toBeVisible();
    await expect(page.locator("[data-canvas] img")).toHaveCount(1);
  });

  test("slides can be reordered by mouse drag or Alt+arrows on a thumbnail", async ({ page }) => {
    await openEditor(page);
    const ids = () =>
      page
        .getByRole("list", { name: "Слайды" })
        .locator("[data-thumb]")
        .evaluateAll((els) => els.map((e) => e.getAttribute("data-thumb")));
    const before = await ids();
    const first = page.locator(`[data-thumb="${before[0]}"]`);
    const a = await first.boundingBox();
    const b = await page.locator(`[data-thumb="${before[1]}"]`).boundingBox();
    await page.mouse.move(a!.x + 20, a!.y + 20);
    await page.mouse.down();
    await page.mouse.move(a!.x + 20, a!.y + 40, { steps: 3 });
    // Aim at the centre of the second thumbnail (closest-centre collision).
    await page.mouse.move(b!.x + b!.width / 2, b!.y + b!.height / 2, { steps: 10 });
    await page.mouse.up();
    await expect.poll(ids).toEqual([before[1], before[0], ...before.slice(2)]);
    await page.keyboard.press("Control+z");
    await expect.poll(ids).toEqual(before);
    // Keyboard path (Alt+ArrowDown on the focused thumbnail)
    await first.focus();
    await page.keyboard.press("Alt+ArrowDown");
    await expect.poll(ids).toEqual([before[1], before[0], ...before.slice(2)]);
    await page.keyboard.press("Control+z");
    await expect.poll(ids).toEqual(before);
  });
});
