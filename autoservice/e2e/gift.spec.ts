import { expect, test } from "@playwright/test";

test.describe("gift game", () => {
  test("gift opens the game; a short run ends without a discount", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("gift-launcher").click();
    const game = page.getByTestId("gift-game");
    await expect(game).toBeVisible();
    await expect(game).toContainText("от 1 800 очков");
    await page.getByTestId("gift-start").click();
    // nobody steers: the first obstacle in the middle lane ends the run
    const result = page.getByTestId("gift-result");
    await expect(result).toBeVisible({ timeout: 40_000 });
    await expect(result).toContainText("До скидки 5% не хватило");
    await page.keyboard.press("Escape");
    await expect(game).toBeHidden();
  });

  test("server issues a code only for a plausible run, and the booking carries it", async ({
    page,
    request,
  }) => {
    // 1900 points can't be driven in 20 seconds
    const fake = await request.post("/api/promo", { data: { score: 1900, seconds: 20 } });
    expect(fake.status()).toBe(422);
    const tooLow = await request.post("/api/promo", { data: { score: 900, seconds: 30 } });
    expect(tooLow.status()).toBe(422);

    const res = await request.post("/api/promo", { data: { score: 1900, seconds: 50 } });
    expect(res.status()).toBe(201);
    const promo = (await res.json()) as { code: string; discount: number };
    expect(promo.discount).toBe(5);
    expect(promo.code).toMatch(/^USTA5-[A-Z2-9]{5}$/);

    const bad = await request.post("/api/feedback", {
      data: { name: "Тест", phone: "+998 90 123-45-67", promoCode: "USTA15-AAAAA" },
    });
    expect(bad.status()).toBe(422);

    await page.goto("/");
    await page.evaluate((p) => localStorage.setItem("usta-gift-promo", JSON.stringify(p)), promo);
    await page.reload();
    await expect(page.getByTestId("gift-launcher")).toHaveAccessibleName(/Ваша скидка 5%/);
    const form = page.getByTestId("booking-form");
    await form.scrollIntoViewIfNeeded();
    await expect(page.getByTestId("booking-promo")).toContainText(promo.code);
    await page.fill("#bf-name", "Игрок");
    await page.fill("#bf-phone", "+998 90 765-43-21");
    await page.getByRole("button", { name: "Отправить заявку" }).click();
    await expect(page.getByTestId("booking-success")).toContainText("Скидка 5% закреплена");
  });
});
