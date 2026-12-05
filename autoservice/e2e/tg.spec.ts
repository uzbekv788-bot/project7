import { expect, test } from "@playwright/test";

test("Mini App shows prices and sends a request", async ({ page }) => {
  await page.goto("/tg");
  const app = page.getByTestId("mini-app");
  await expect(app).toContainText("Цены на работы");
  await expect(app).toContainText(/от\s120\s000\sсум/);
  await page
    .getByRole("navigation", { name: "Разделы" })
    .getByRole("button", { name: "Запись" })
    .click();
  const form = page.getByTestId("booking-form");
  await form.getByLabel("Имя").fill("Шерзод");
  await form.getByLabel("Телефон").fill("+998 93 555-12-34");
  await form.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByTestId("booking-success")).toContainText("+998 93 555-12-34");

  await page
    .getByRole("navigation", { name: "Разделы" })
    .getByRole("button", { name: "Вопрос" })
    .click();
  await expect(page.getByTestId("chat-panel")).toBeVisible();
});
