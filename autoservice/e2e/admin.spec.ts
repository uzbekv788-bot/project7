import { expect, test } from "@playwright/test";
import { adminLogin, ask, openChat } from "./helpers";

test("admin pages require login", async ({ page }) => {
  await page.goto("/admin/qa");
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fqa/);
  await page.getByLabel("Пароль").fill("wrong");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page.locator("form").getByRole("alert")).toHaveText("Неверный пароль");
});

test("an answer added in the admin is what the assistant gives", async ({ page }) => {
  await adminLogin(page);
  await page.getByRole("link", { name: "База ответов" }).click();
  await page.getByRole("button", { name: "Добавить ответ" }).click();
  await page.getByLabel("Вопрос клиента").fill("Есть ли у вас эвакуатор?");
  await page
    .getByLabel("Ответ", { exact: true })
    .fill("Да, эвакуатор по Ташкенту — 250 000 сум, приедет за 40 минут.");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText("Ответ добавлен")).toBeVisible();
  await expect(page.getByTestId("qa-list")).toContainText("Есть ли у вас эвакуатор?");

  await page.goto("/");
  await openChat(page);
  const answer = await ask(page, "У вас есть эвакуатор");
  await expect(answer).toHaveAttribute("data-source", "base");
  await expect(answer).toContainText("эвакуатор по Ташкенту — 250 000 сум");

  // the conversation shows up in the admin, where a message can be edited and deleted
  await page.goto("/admin/chats");
  const conversation = page.getByTestId("admin-conversation");
  await expect(conversation).toContainText("У вас есть эвакуатор");
  const reply = conversation.locator("div.group", { hasText: "эвакуатор по Ташкенту" });
  await reply.hover();
  await reply.getByRole("button", { name: "Изменить сообщение" }).click();
  await page.getByLabel("Текст сообщения").fill("Да, эвакуатор есть. Цена 250 000 сум.");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByText("Сообщение изменено")).toBeVisible();
  await expect(conversation).toContainText("Цена 250 000 сум.");
  const edited = conversation.locator("div.group", { hasText: "Цена 250 000 сум." });
  await edited.hover();
  await edited.getByRole("button", { name: "Удалить" }).click();
  await edited.getByRole("button", { name: "Подтвердить удаление" }).click();
  await expect(conversation).not.toContainText("Цена 250 000 сум.");
});

test("content and prices changed in the admin appear on the site", async ({ page }) => {
  await adminLogin(page);
  await page.goto("/admin/content");
  const title = page
    .getByTestId("content-form")
    .getByRole("textbox", { name: "Заголовок", exact: true });
  const original = await title.inputValue();
  await title.fill("Ремонт и ТО в Ташкенте за один день");
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(page.getByText("Контент сохранён, сайт обновлён")).toBeVisible();

  await page.goto("/admin/services");
  await page.getByRole("button", { name: "Добавить услугу" }).click();
  await page.getByLabel("Название", { exact: true }).fill("Чистка дроссельной заслонки");
  await page.getByLabel("Цена, сум").fill("180000");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByText("Услуга добавлена")).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /Ремонт\sи\sТО\sв\sТашкенте\sза\sодин\sдень/,
  );
  await expect(page.getByTestId("price-list")).toContainText("Чистка дроссельной заслонки");
  await expect(page.getByTestId("price-list")).toContainText(/от\s180\s000\sсум/);

  // hide the service and restore the title
  await page.goto("/admin/services");
  const row = page.getByTestId("services-admin").locator("li", { hasText: "Чистка дроссельной" });
  await row.getByRole("switch", { name: "Показывать на сайте" }).click();
  await page.goto("/admin/content");
  await page
    .getByTestId("content-form")
    .getByRole("textbox", { name: "Заголовок", exact: true })
    .fill(original);
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(page.getByText("Контент сохранён, сайт обновлён")).toBeVisible();

  await page.goto("/");
  await expect(page.getByTestId("price-list")).not.toContainText("Чистка дроссельной заслонки");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ремонт авто");
});
