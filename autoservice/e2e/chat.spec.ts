import { expect, test } from "@playwright/test";
import { ask, openChat } from "./helpers";

test("assistant answers from the base first, then from the agent, and saves it", async ({
  page,
}) => {
  await page.goto("/");
  await openChat(page);

  await page
    .getByTestId("chat-suggestions")
    .getByRole("button", { name: "Какие у вас часы работы?" })
    .click();
  const fromBase = page.getByTestId("assistant-message").last();
  await expect(fromBase).toHaveAttribute("data-source", "base");
  await expect(fromBase).toContainText("с 9:00 до 20:00");
  await expect(fromBase).toContainText("Из базы ответов сервиса");

  const fromAi = await ask(page, "Делаете ли вы полировку фар на Kia K5?");
  await expect(fromAi).toHaveAttribute("data-source", "ai");
  await expect(fromAi).toContainText("Тестовый ответ ассистента");

  // the same question again now comes from the base the agent filled in
  const cached = await ask(page, "делаете полировку фар на kia k5");
  await expect(cached).toHaveAttribute("data-source", "base");
});

test("visitor edits and deletes own messages, history survives reload", async ({ page }) => {
  await page.goto("/");
  await openChat(page);
  await ask(page, "Где вы находитесь?");
  const second = await ask(page, "Сколько стоит заправка кондиционера?");
  await expect(second).toContainText("250 000 сум");

  // edit the first question → its answer is recomputed in place
  const firstUser = page.getByTestId("user-message").first();
  await firstUser.hover();
  await firstUser.getByRole("button", { name: "Изменить сообщение" }).click();
  const editor = page.getByRole("textbox", { name: "Изменить сообщение" });
  await editor.fill("Какие способы оплаты принимаете?");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByTestId("user-message").first()).toContainText("Какие способы оплаты");
  await expect(page.getByTestId("user-message").first()).toContainText("изменено");
  await expect(page.getByTestId("assistant-message").nth(0)).toContainText("Uzcard");
  await expect(page.getByTestId("assistant-message")).toHaveCount(2);

  // delete the second question → its answer goes too
  const secondUser = page.getByTestId("user-message").nth(1);
  await secondUser.hover();
  await secondUser.getByRole("button", { name: "Удалить сообщение" }).click();
  await expect(page.getByTestId("user-message")).toHaveCount(1);
  await expect(page.getByTestId("assistant-message")).toHaveCount(1);

  await page.reload();
  await openChat(page);
  await expect(page.getByTestId("user-message")).toHaveCount(1);
  await expect(page.getByTestId("user-message").first()).toContainText("Какие способы оплаты");

  await page.getByRole("button", { name: "Начать новый диалог" }).click();
  await expect(page.getByTestId("user-message")).toHaveCount(0);
  await expect(page.getByTestId("chat-suggestions")).toBeVisible();
});
