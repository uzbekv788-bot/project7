import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { E2E_ADMIN_PASSWORD } from "../playwright.config";

export async function adminLogin(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Пароль").fill(E2E_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page.getByRole("heading", { name: "Обзор" })).toBeVisible();
}

export async function adminApi(request: APIRequestContext) {
  const res = await request.post("/api/admin/login", { data: { password: E2E_ADMIN_PASSWORD } });
  expect(res.ok()).toBeTruthy();
}

export async function openChat(page: Page) {
  await page.getByTestId("chat-launcher").click();
  await expect(page.getByTestId("chat-panel")).toBeVisible();
}

export async function ask(page: Page, text: string) {
  const before = await page.getByTestId("assistant-message").count();
  await page.locator("#chat-input").fill(text);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("assistant-message")).toHaveCount(before + 1, { timeout: 20_000 });
  return page.getByTestId("assistant-message").last();
}
