import { expect, test } from "@playwright/test";
import { returningVisitor, watchErrors } from "./helpers";

test.describe("first visit", () => {
  test("home: the title's words are spaced apart and the enter button leads into the saga", async ({ page }) => {
    const watch = watchErrors(page);
    await page.goto("/ru/");
    const title = page.locator("#hero-title");
    await expect(title).toHaveAttribute("aria-label", "ЛЕГЕНДА О КРАТОСЕ");
    await page.waitForTimeout(2500);
    // Every pair of neighbouring words on one line must have a visible gap (at least 0.2em).
    const gaps = await title.evaluate((h1) => {
      const size = parseFloat(getComputedStyle(h1).fontSize);
      const words = [...h1.querySelectorAll(":scope > span > span")].map((w) => w.getBoundingClientRect());
      const out: number[] = [];
      for (let i = 1; i < words.length; i++) {
        if (Math.abs(words[i].top - words[i - 1].top) < 4) out.push((words[i].left - words[i - 1].right) / size);
      }
      return { count: words.length, gaps: out };
    });
    expect(gaps.count).toBe(3);
    for (const g of gaps.gaps) expect(g).toBeGreaterThan(0.2);
    // No generated 3D scene or loader cursor on the home page.
    await expect(page.locator(".lok-hero canvas")).toHaveCount(0);
    const enter = page.getByRole("button", { name: /Войти в мир/ });
    await expect(enter).toBeVisible({ timeout: 8000 });
    await enter.click();
    await page.waitForURL(/\/ru\/saga\/$/, { timeout: 8000 });
    watch.expectNone();
  });

  test("spoiler gate hides the story until accepted and remembers the choice", async ({ page }) => {
    await page.goto("/en/history/");
    const gate = page.getByRole("alertdialog");
    await expect(gate).toBeVisible();
    await gate.getByRole("button").click();
    await expect(gate).toHaveCount(0);
    await page.goto("/en/secrets/");
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  });
});

test.describe("interactive archive", () => {
  test.beforeEach(async ({ page }) => returningVisitor(page));

  test("realm map: game toggle, location select, deep link, layers", async ({ page }) => {
    const watch = watchErrors(page);
    await page.goto("/en/realms/midgard/");
    await page.getByRole("radio", { name: /Ragnar/ }).click();
    await expect(page).toHaveURL(/game=ragnarok/);
    const node = page.locator("svg [role=button]").first();
    const name = (await node.getAttribute("aria-label")) ?? "";
    await node.click();
    await expect(page).toHaveURL(/loc=/);
    await expect(page.locator("#rm-loc-title")).toHaveText(name.replace(/\s*\(.*$/, ""));
    await page.goto("/en/realms/midgard/?game=gow2018&loc=lake-of-nine");
    await expect(page.locator("#rm-loc-title")).toHaveText(/Lake of Nine/);
    await expect(page.getByText(/Reconstructed from in-game geography/i).first()).toBeVisible();
    watch.expectNone();
  });

  test("language switch keeps the page, query and hash", async ({ page, isMobile }) => {
    await page.goto("/ru/realms/midgard/?game=gow2018&loc=lake-of-nine");
    if (isMobile) await page.getByRole("button", { name: /Меню|Открыть меню/ }).click();
    await page.locator('a[hreflang="en"]:visible').first().click();
    await expect(page).toHaveURL(/\/en\/realms\/midgard\/\?game=gow2018&loc=lake-of-nine$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.goto("/");
    await expect(page).toHaveURL(/\/en\/$/);
  });

  test("weapons: the Blades of Chaos load the supplied 3D model; other tabs show official images", async ({ page }) => {
    const watch = watchErrors(page);
    const glb = page.waitForResponse((r) => r.url().endsWith("/models/blades-of-chaos.glb") && r.ok());
    await page.goto("/ru/weapons/");
    const tabs = page.getByRole("tab");
    await expect(tabs).toHaveCount(8);
    await expect(page.getByTestId("blades-viewer").locator("canvas")).toBeVisible({ timeout: 15_000 });
    await glb;
    await page.getByRole("tab", { name: "Топор Левиафана" }).click();
    await expect(page).toHaveURL(/\?w=leviathan-axe/);
    await expect(page.getByTestId("blades-viewer")).toHaveCount(0);
    await expect(page.locator("#weapon-panel img").first()).toBeVisible();
    watch.expectNone();
  });

  test("relationship map: era toggle, type filter, node opens the profile", async ({ page }) => {
    const watch = watchErrors(page);
    await page.goto("/en/relationships/");
    await page.getByRole("radio", { name: /Norse/ }).click();
    await expect(page).toHaveURL(/era=norse/);
    const killed = page.getByRole("button", { name: "Killed", exact: true });
    await killed.click();
    await expect(killed).toHaveAttribute("aria-pressed", "false");
    await page.locator('svg a[href$="/characters/freya/"]').click();
    await expect(page).toHaveURL(/\/en\/characters\/freya\/$/);
    await expect(page.locator("h1")).toContainText("Freya");
    watch.expectNone();
  });

  test("family tree: a click opens the profile", async ({ page }) => {
    await page.goto("/ru/family/");
    await page.locator('svg a[href$="/characters/atreus/"]').click();
    await expect(page).toHaveURL(/\/ru\/characters\/atreus\/$/);
  });

  test("characters: profiles are recorded as recently viewed", async ({ page }) => {
    await page.goto("/en/characters/athena/");
    await expect(page.locator("h1")).toContainText("Athena");
    await page.waitForFunction(() => localStorage.getItem("lok-recent")?.includes("athena"));
    await page.goto("/en/characters/");
    await expect(page.getByRole("region", { name: /Recently viewed/ }).getByRole("link", { name: /Athena/ })).toBeVisible();
  });

  test("gallery: filter, lightbox with keyboard, attribution", async ({ page }) => {
    const watch = watchErrors(page);
    await page.goto("/en/gallery/");
    const thumbs = page.locator("main button[aria-haspopup=dialog]");
    const all = await thumbs.count();
    expect(all).toBeGreaterThan(40);
    await page.getByRole("radio", { name: "Norse era" }).click();
    expect(await thumbs.count()).toBeLessThan(all);
    await thumbs.first().click();
    const box = page.locator("[aria-labelledby=lb-title]");
    await expect(box).toBeVisible();
    await expect(box.getByText(/Sony Interactive Entertainment/)).toBeVisible();
    // A discreet copyright line only: no promotional links out of the site.
    await expect(box.locator("a[href^='http']")).toHaveCount(0);
    const first = await box.locator("h2").innerText();
    await page.keyboard.press("ArrowRight");
    await expect(box.locator("h2")).not.toHaveText(first);
    await page.keyboard.press("Escape");
    await expect(box).toHaveCount(0);
    watch.expectNone();
  });

  test("search: palette from the header and the full search page", async ({ page, isMobile }) => {
    await page.goto("/ru/");
    if (!isMobile) {
      await page.keyboard.press("Control+k");
      const input = page.getByRole("combobox");
      await input.fill("Мимир");
      await expect(page.getByRole("option").first()).toContainText("Мимир");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/ru\/characters\/mimir\/$/);
    }
    await page.goto("/ru/search/?q=Athena");
    await expect(page.getByRole("link", { name: /Афина/ }).first()).toBeVisible();
  });

  test("timeline: a game link filters the events", async ({ page }) => {
    await page.goto("/en/timeline/?game=gow3");
    await expect(page.locator("#tl-events select")).toHaveValue("gow3");
    const before = await page.locator("main li.relative").count();
    expect(before).toBeGreaterThan(0);
    await page.locator("#tl-events select").selectOption("all");
    await expect(page).not.toHaveURL(/game=/);
    expect(await page.locator("main li.relative").count()).toBeGreaterThan(before);
  });

  test("atlas: the nine realms open in one interactive map with zoom", async ({ page }) => {
    const watch = watchErrors(page);
    await page.goto("/en/realms/");
    const tabs = page.getByRole("tablist", { name: "Realms" }).getByRole("tab");
    await expect(tabs).toHaveCount(9);
    await expect(page.locator("#atlas-t")).toContainText("Midgard");
    await page.getByRole("tab", { name: "Vanaheim" }).click();
    await expect(page).toHaveURL(/realm=vanaheim/);
    await expect(page.locator("#atlas-t")).toContainText("Vanaheim");
    await expect(page.getByRole("tab", { name: "Vanaheim" })).toHaveAttribute("aria-selected", "true");
    // Keyboard: arrow keys move between realms.
    await page.getByRole("tab", { name: "Vanaheim" }).press("ArrowRight");
    await expect(page.getByRole("tab", { selected: true })).not.toHaveText("Vanaheim");
    const node = page.locator("#atlas-panel svg [role=button]").first();
    await expect(node).toBeVisible();
    watch.expectNone();
  });

  test("characters: every card shows an image or an emblem, and no portrait is shared", async ({ page }) => {
    await page.goto("/en/characters/");
    const cards = page.locator("main ul > li > a[aria-label]");
    const n = await cards.count();
    expect(n).toBeGreaterThan(60);
    const info = await cards.evaluateAll((as) =>
      as.map((a) => ({ img: a.querySelector("img")?.getAttribute("src") ?? null, emblem: !!a.querySelector("[data-emblem]") })),
    );
    for (const c of info) expect(c.img !== null || c.emblem).toBe(true);
    const srcs = info.map((c) => c.img).filter(Boolean);
    expect(new Set(srcs).size).toBe(srcs.length);
    await expect(page.getByText("Image unavailable")).toHaveCount(0);
  });
});

test.describe("soundtrack", () => {
  test.beforeEach(async ({ page }) => returningVisitor(page, { music: true }));

  test("soundtrack: starts by itself or on the first interaction, keeps playing across pages, pause is remembered", async ({ page }) => {
    const watch = watchErrors(page);
    await page.goto("/en/characters/");
    const panel = page.getByTestId("soundtrack");
    const pause = panel.getByRole("button", { name: /Pause/ });
    // Either the browser allowed autoplay, or the "Enable sound" prompt starts it.
    const prompt = page.getByTestId("enable-sound");
    await expect(pause.or(prompt)).toBeVisible({ timeout: 8000 });
    if (await prompt.isVisible()) await prompt.click();
    await expect(pause).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("enable-sound")).toHaveCount(0);
    expect(await page.evaluate(() => document.querySelectorAll("audio").length + ((window as unknown as { __lokAudio?: unknown }).__lokAudio ? 1 : 0))).toBe(1);
    await page.waitForTimeout(1500);
    const before = await page.evaluate(() => JSON.parse(sessionStorage.getItem("lok-music") ?? "{}").t ?? 0);
    expect(before).toBeGreaterThan(0);
    // Client-side navigation keeps the same track running.
    await page.getByRole("link", { name: /The Legend of Kratos/i }).first().click();
    await page.waitForURL(/\/en\/$/);
    await expect(panel.getByRole("button", { name: /Pause/ })).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(1500);
    const after = await page.evaluate(() => JSON.parse(sessionStorage.getItem("lok-music") ?? "{}").t ?? 0);
    expect(after).toBeGreaterThan(before);
    await panel.getByRole("button", { name: /Pause/ }).click();
    await expect(panel.getByRole("button", { name: /Play music/ })).toHaveAttribute("aria-pressed", "false");
    // A pause is a choice: after a reload the music stays off and no prompt nags.
    await page.reload();
    await page.waitForTimeout(1200);
    await expect(page.getByTestId("soundtrack").getByRole("button", { name: /Play music/ })).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("enable-sound")).toHaveCount(0);
    watch.expectNone();
  });
});
