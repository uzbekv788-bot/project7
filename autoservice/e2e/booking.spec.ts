import { expect, test } from "@playwright/test";
import { adminLogin } from "./helpers";

test("booking form validates, masks the phone and reaches the admin panel", async ({ page }) => {
  await page.goto("/#booking");
  const form = page.getByTestId("booking-form");
  await form.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(form).toContainText("Введите имя");
  await expect(form).toContainText("Номер в формате +998 90 123-45-67");

  await form.getByLabel("Имя").fill("Азиз Каримов");
  const phone = form.getByLabel("Телефон");
  await phone.click();
  await phone.pressSequentially("901234567");
  await expect(phone).toHaveValue("+998 90 123-45-67");
  await form.getByLabel("Автомобиль").fill("Chevrolet Gentra, 2020");
  await form.getByLabel("Госномер, если хотите").fill("01a777aa");
  await form.getByLabel("Услуга").selectOption("Замена ГРМ");
  await form.getByLabel("Что случилось").fill("Плановая замена ремня");
  await form.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByTestId("booking-success")).toContainText("Заявка принята");
  await expect(page.getByTestId("booking-success")).toContainText("+998 90 123-45-67");

  await adminLogin(page);
  await page.getByRole("link", { name: "Заявки" }).first().click();
  const item = page.getByTestId("feedback-list").locator("li", { hasText: "Азиз Каримов" });
  await expect(item).toContainText("+998 90 123-45-67");
  await expect(item).toContainText("Замена ГРМ");
  await expect(item.getByLabel("Госномер 01 A 777 AA")).toBeVisible();

  await item.getByLabel("Статус заявки").selectOption("in_progress");
  await expect(page.getByText("Статус: в работе")).toBeVisible();
  await page.reload();
  await expect(
    page
      .getByTestId("feedback-list")
      .locator("li", { hasText: "Азиз Каримов" })
      .getByLabel("Статус заявки"),
  ).toHaveValue("in_progress");
});
