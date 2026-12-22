import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const problems = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const list: string[] = [];
  problems.set(page, list);
  page.on("pageerror", (e) => list.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) list.push(m.text()); });
  // Software rendering is slow; low detail keeps the tests about behaviour.
  await page.addInitScript(() => { if (!localStorage.getItem("ashfrost.settings")) localStorage.setItem("ashfrost.settings", JSON.stringify({ graphics: "low" })); });
});
test.afterEach(({ page }) => { expect(problems.get(page)).toEqual([]); });

const fake = (n: number, tag = "") => ({
  provider: "groq", rejected: 0,
  questions: Array.from({ length: n }, (_, i) => ({
    id: `q${tag}${i}`, game: "gow3", theme: "lore", difficulty: "medium", format: "multiple", source: "ai",
    question: `${["Amber", "Birch", "Copper", "Dune", "Elder"][i]} sample ${tag} item number ${i}?`, options: ["Right", "Wrong A", "Wrong B", "Wrong C"], answer: 0, explanation: "Because the test says so.",
  })),
});
const pick = (page: Page, name: string) => page.getByRole("radio", { name, exact: true }).check();
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test("home links lead to every section", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await noOverflow(page);
  for (const [name, url] of [["AI question generator", "/forge"], ["Explore the universe", "/realms"], ["Start quiz", "/quiz"]] as const) {
    await page.goto("/");
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(url));
  }
});

test("archive quiz plays through to results and restarts", async ({ page }) => {
  test.slow(); // ten questions, each redrawing the scene in software
  await page.goto("/quiz?new=1");
  const first = await page.getByRole("heading", { level: 1 }).innerText();
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`${i + 1} of 10`)).toBeVisible();
    await page.locator("main ul button").first().click();
    await expect(page.getByText(/^(Correct|Not this time)$/).first()).toBeVisible();
    await page.getByRole("button", { name: i === 9 ? "See your result" : "Next question" }).click();
  }
  await expect(page.getByRole("heading", { level: 1 })).toContainText("%");
  await expect(page.locator("ol > li")).toHaveCount(10);
  await noOverflow(page);
  await page.getByRole("button", { name: "Restart this quiz" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(first.replace(/\n+/g, ""));
});

test("forge sends the settings, scores by keyboard and offers another", async ({ page }) => {
  const sent: Record<string, unknown>[] = [];
  await page.route("**/api/generate", (r) => { const b = r.request().postDataJSON(); sent.push(b); return r.fulfill({ json: fake(b.count, `r${sent.length}`) }); });
  await page.goto("/forge");
  await pick(page, "God of War III");
  await pick(page, "Legendary");
  await pick(page, "Boss battles");
  await pick(page, "5");
  await page.getByRole("button", { name: "Generate 5 questions" }).click();
  await expect(page).toHaveURL(/\/quiz/);
  expect(sent[0]).toMatchObject({ lang: "en", game: "gow3", difficulty: "legendary", kind: "bosses", count: 5 });
  for (let i = 0; i < 5; i++) {
    await expect(page.getByText(`${i + 1} of 5`)).toBeVisible();
    await page.keyboard.press(i === 4 ? "2" : "1");
    await page.keyboard.press("Enter");
  }
  await expect(page.getByText("80%")).toBeVisible();
  await expect(page.getByText("You chose: Wrong A")).toBeVisible();
  await page.getByRole("button", { name: "Generate another quiz" }).click();
  await expect(page).toHaveURL(/\/forge/);
});

test("forge waits out a rate limit, then finishes", async ({ page }) => {
  let n = 0;
  await page.route("**/api/generate", (r) => (n++ === 0 ? r.fulfill({ status: 429, json: { error: { code: "rate_limited", message: "", retryAfter: 1 } } }) : r.fulfill({ json: fake(5, `x${n}`) })));
  await page.goto("/forge");
  await pick(page, "5");
  await page.getByRole("button", { name: "Generate 5 questions" }).click();
  await expect(page.getByText(/asked for a pause/)).toBeVisible();
  await expect(page).toHaveURL(/\/quiz/);
});

test("without a key the forge explains itself and the archive still works", async ({ page }) => {
  await page.goto("/forge");
  await page.getByRole("button", { name: "Generate 10 questions" }).click();
  await expect(page.locator("main [role=alert]")).toContainText("needs to add a Groq or Gemini key");
  await page.getByRole("button", { name: "Use the archive instead" }).click();
  await expect(page.getByText("1 of 10")).toBeVisible();
});

test("the timer runs out", async ({ page }) => {
  await page.addInitScript((s) => sessionStorage.setItem("ashfrost.session", JSON.stringify(s)), { settings: { source: "ai", count: 5, difficulty: "easy", game: "gow3", kind: "mixed", timer: 2 }, questions: fake(5).questions });
  await page.goto("/quiz");
  await expect(page.getByText("Out of time")).toBeVisible();
  await expect(page.getByText("Score 0")).toBeVisible();
});

test("characters and realms switch, link and go back", async ({ page }) => {
  await page.goto("/characters?view=odin");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Odin");
  await page.getByRole("button", { name: "Heimdall" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Heimdall");
  await noOverflow(page);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Odin");
  await page.goto("/realms");
  await page.getByRole("button", { name: "Next realm" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Underworld");
  await noOverflow(page);
});

test("settings persist, and music stays off once turned off", async ({ page }) => {
  await page.goto("/forge");
  const music = page.getByRole("button", { name: /^Music/ });
  await page.getByRole("heading", { level: 1 }).click();
  await expect(music).toHaveText("Music on");
  await music.click();
  await expect(music).toHaveText("Music off");
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(music).toHaveText("Music off");
  await page.getByLabel("Mute all sound").check();
  await expect(page.getByText(/No key is set on the server/)).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await page.reload();
  await expect(music).toHaveText("Music off");
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByLabel("Mute all sound")).toBeChecked();
});

test("the whole site switches to Russian, and so does the AI request", async ({ page }) => {
  let lang = "";
  await page.route("**/api/generate", (r) => {
    lang = r.request().postDataJSON().lang;
    const f = fake(5);
    return r.fulfill({ json: { ...f, questions: f.questions.map((q, i) => ({ ...q, lang: "ru", question: `Проверочный вопрос ${["один", "два", "три", "четыре", "пять"][i]}?` })) } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Русский" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.getByRole("link", { name: "Начать викторину" })).toBeVisible();
  await noOverflow(page);
  await page.goto("/characters?view=odin");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Один");
  await expect(page).toHaveTitle("Персонажи | Ashfrost");
  await noOverflow(page);
  await page.goto("/realms?view=helheim");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Хельхейм");
  await page.goto("/forge");
  await pick(page, "5");
  await noOverflow(page);
  await page.getByRole("button", { name: "Создать 5 вопросов" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Проверочный вопрос");
  expect(lang).toBe("ru");
});

test("switching language mid-quiz keeps the same archive question", async ({ page }) => {
  await page.goto("/quiz?new=1");
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).not.toHaveText(/[а-яё]/i);
  await page.getByRole("button", { name: "Русский" }).click();
  await expect(h1).toHaveText(/[а-яё]/i);
  await page.locator("main ul button").first().click();
  await expect(page.getByRole("button", { name: "Следующий вопрос" })).toBeVisible();
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("button", { name: "Next question" })).toBeVisible();
});

test("a Russian browser gets Russian first", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ locale: "ru-RU", baseURL });
  const page = await context.newPage();
  await page.goto("/forge");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Выковать викторину");
  await context.close();
});

test("own tracks play when the site opens and survive a reload", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { played: string[] };
    w.played = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { w.played.push(this.src); return play.call(this); };
  });
  const played = () => page.evaluate(() => (window as unknown as { played: string[] }).played);
  await page.goto("/forge");
  await page.getByRole("button", { name: "Settings" }).click();
  const input = page.locator("dialog input[type=file]").nth(1);
  await input.setInputFiles({ name: "notes.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("not audio") });
  await expect(page.getByText(/^Skipped 1/)).toBeVisible();
  await input.setInputFiles("public/sounds/wrong.mp3");
  await expect(page.locator("dialog ol li")).toHaveText("wrong.mp3");
  await expect(page.getByRole("button", { name: /^Music/, includeHidden: true })).toHaveText("Music on");
  await page.reload();
  await page.getByRole("heading", { level: 1 }).click();
  await expect(page.getByRole("button", { name: /^Music/ })).toHaveText("Music on");
  await expect.poll(async () => (await played()).filter((u) => u.startsWith("blob:")).length).toBeGreaterThan(1);
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.locator("dialog ol li")).toHaveText("wrong.mp3");
  await page.getByRole("button", { name: "Use the built-in music" }).click();
  await expect(page.locator("dialog ol li")).toHaveCount(0);
});

test("a visitor's own images show on their page only and can be removed", async ({ page }) => {
  await page.goto("/characters?view=odin");
  const input = page.locator("main input[type=file]"), image = page.locator("[data-backdrop] img:not([aria-hidden])");
  const png = (name: string) => ({ name, mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
  await input.setInputFiles({ name: "broken.png", mimeType: "image/png", buffer: Buffer.from("no") });
  await expect(page.getByText(/^Skipped 1/)).toBeVisible();
  await input.setInputFiles([png("a.png"), png("b.png")]);
  await expect(page.getByText("1 of 2")).toBeVisible();
  await noOverflow(page);
  await page.getByRole("button", { name: "Full screen" }).click();
  await expect(page.locator("dialog[open] img")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("2 of 2")).toBeVisible();
  await page.goto("/characters?view=thor");
  await expect(page.getByText("No image yet: Thor")).toBeVisible();
  await expect(image).toHaveCount(0);
  await page.goto("/characters?view=odin");
  await page.getByRole("button", { name: "Remove this one" }).click();
  await expect(page.getByText("1 of 2")).toHaveCount(0);
  await expect(image).toBeVisible();
  await page.getByRole("button", { name: "Remove this one" }).click();
  await expect(image).toHaveCount(0);
});

test("the first click starts music and still does its own job", async ({ page }) => {
  // A browser that blocks autoplay leaves resume() pending.
  await page.addInitScript(() => { AudioContext.prototype.resume = () => new Promise(() => {}); });
  await page.goto("/forge");
  const music = page.getByRole("button", { name: /^Music/ });
  await page.waitForTimeout(800);
  await expect(music).toHaveText("Music off");
  await pick(page, "5");
  await expect(page.getByRole("button", { name: "Generate 5 questions" })).toBeVisible();
  await expect(music).toHaveText("Music on");
});

test("one pick sorts every file to its page and the player", async ({ page }) => {
  const png = (name: string) => ({ name, mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
  await page.goto("/characters?view=thor");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.locator("dialog input[type=file]").first().setInputFiles([png("thor-1.png"), png("thor-2.png"), png("odin-1.png"), png("holiday.png"), { name: "music-1.mp3", mimeType: "audio/mpeg", buffer: readFileSync("public/sounds/wrong.mp3") }]);
  await expect(page.getByText("Added: images 3, tracks 1. Skipped 1.")).toBeVisible();
  await expect(page.locator("dialog ol li")).toHaveText("music-1.mp3");
  await page.getByRole("button", { name: "Close" }).first().click();
  await expect(page.getByText("1 of 2")).toBeVisible();
  await page.goto("/characters?view=odin");
  await expect(page.locator("[data-backdrop] img:not([aria-hidden])")).toBeVisible();
});
