import { expect, test } from "@playwright/test";
import { E2E_WEBHOOK_SECRET } from "../playwright.config";
import { adminApi } from "./helpers";

test("admin API is closed without a session", async ({ request }) => {
  for (const path of ["/api/admin/stats", "/api/admin/qa", "/api/admin/feedback"]) {
    expect((await request.get(path)).status()).toBe(401);
  }
});

test("feedback API validates input", async ({ request }) => {
  const bad = await request.post("/api/feedback", { data: { name: "А", phone: "+998 12 000" } });
  expect(bad.status()).toBe(422);
  const badPlate = await request.post("/api/feedback", {
    data: { name: "Азиз", phone: "+998 90 123-45-67", plate: "ABC" },
  });
  expect(badPlate.status()).toBe(422);
});

test("visitor cannot touch someone else's message", async ({ request, playwright }) => {
  const res = await request.post("/api/chat", { data: { message: "Сколько стоит ГРМ?" } });
  const { user } = await res.json();
  const stranger = await playwright.request.newContext({
    baseURL: test.info().project.use.baseURL,
  });
  expect((await stranger.delete(`/api/chat/messages/${user.id}`)).status()).toBe(404);
  expect(
    (await stranger.patch(`/api/chat/messages/${user.id}`, { data: { content: "x" } })).status(),
  ).toBe(404);
  await stranger.dispose();
});

test("telegram webhook checks the secret and answers via the assistant", async ({ request }) => {
  expect((await request.post("/api/telegram/webhook", { data: {} })).status()).toBe(403);
  const ok = await request.post("/api/telegram/webhook", {
    headers: { "X-Telegram-Bot-Api-Secret-Token": E2E_WEBHOOK_SECRET },
    data: {
      update_id: 1,
      message: {
        message_id: 1,
        chat: { id: 5550001, type: "private" },
        text: "Где вы находитесь?",
      },
    },
  });
  expect(ok.status()).toBe(200);
  await adminApi(request);
  const chats = await (await request.get("/api/admin/chats")).json();
  expect(chats.items.some((c: { channel: string }) => c.channel === "telegram")).toBeTruthy();
});
