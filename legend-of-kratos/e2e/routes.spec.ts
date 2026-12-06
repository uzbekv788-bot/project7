import { expect, test } from "@playwright/test";
import { returningVisitor, watchErrors } from "./helpers";

const routes = ["/", "/saga/", "/history/", "/timeline/", "/characters/", "/relationships/", "/family/", "/battles/", "/weapons/", "/realms/", "/greece/", "/gallery/", "/compare/", "/secrets/", "/search/", "/sources/"];
const deep = ["/characters/kratos/", "/characters/athena/", "/characters/odin/", "/characters/atreus/", "/realms/midgard/", "/realms/vanaheim/", "/realms/asgard/", "/realms/muspelheim/"];
const titles: Record<string, RegExp> = { ru: /Легенда о Кратосе/, en: /The Legend of Kratos/ };

for (const locale of ["ru", "en"] as const) {
  test.describe(`${locale} pages`, () => {
    for (const route of [...routes, ...deep]) {
      test(`${route} renders cleanly`, async ({ page }) => {
        const watch = watchErrors(page);
        await returningVisitor(page);
        const res = await page.goto(`/${locale}${route}`);
        expect(res?.status()).toBe(200);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expect(page).toHaveTitle(titles[locale]);
        await expect(page.locator("h1")).toHaveCount(1);
        await expect(page.locator("main#main")).toBeVisible();
        // No horizontal scrolling on any screen size.
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(1);
        // Internal links stay in the current language (the language switcher is the only exception).
        const foreign = await page.$$eval(
          `a[href^="/"]:not([hreflang])`,
          (as, l) => as.map((a) => a.getAttribute("href")!).filter((h) => !h.startsWith(`/${l}/`) && !h.startsWith("/media/")),
          locale,
        );
        expect(foreign).toEqual([]);
        await page.waitForLoadState("networkidle");
        watch.expectNone();
      });
    }
  });
}

test("root redirects to Russian by default and to the saved language", async ({ page }) => {
  await page.goto("/");
  await page.waitForURL(/\/ru\/$/);
  await page.evaluate(() => localStorage.setItem("lok-locale", "en"));
  await page.goto("/");
  await page.waitForURL(/\/en\/$/);
});

test("unknown URLs show the bilingual 404", async ({ page }) => {
  const res = await page.goto("/ru/no-such-page/");
  expect(res?.status()).toBe(404);
  await expect(page.getByText("Страница не найдена")).toBeVisible();
  await expect(page.getByText("Page not found")).toBeVisible();
});
