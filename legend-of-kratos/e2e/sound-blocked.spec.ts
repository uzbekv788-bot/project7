import { expect, test } from "@playwright/test";
import { returningVisitor, watchErrors } from "./helpers";

// A browser that refuses to start sound until the visitor interacts with the page.
// (Headless Chromium's own autoplay flags are not deterministic under the test runner.)
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    let gesture = false;
    for (const g of ["pointerdown", "keydown", "touchend"]) window.addEventListener(g, () => (gesture = true), { capture: true });
    const real = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (!gesture) return Promise.reject(new DOMException("play() needs a user gesture", "NotAllowedError"));
      return real.call(this);
    };
  });
});

test("an Enable sound button appears and the first click anywhere starts the music", async ({ page }) => {
  const watch = watchErrors(page);
  await returningVisitor(page, { music: true });
  await page.goto("/ru/history/");
  const prompt = page.getByTestId("enable-sound");
  await expect(prompt).toBeVisible({ timeout: 8000 });
  await expect(prompt).toHaveText(/Включить звук/);
  await page.locator("main h1").click();
  await expect(page.getByTestId("soundtrack").getByRole("button", { name: /Пауза|Pause/ })).toHaveAttribute("aria-pressed", "true");
  await expect(prompt).toHaveCount(0);
  watch.expectNone();
});
