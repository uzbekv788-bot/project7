import { expect, type Page } from "@playwright/test";

/** Collects console errors and uncaught exceptions for the whole test. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("response", (r) => {
    if (r.status() >= 400 && !r.url().endsWith("/favicon.ico")) errors.push(`${r.status()} ${r.url()}`);
  });
  return {
    errors,
    expectNone: () => expect(errors, errors.join("\n")).toEqual([]),
  };
}

/** Skip the one-time intro loader and spoiler gate unless a test wants them. */
export async function returningVisitor(page: Page, { spoilers = true } = {}) {
  await page.addInitScript((ok) => {
    try {
      sessionStorage.setItem("lok-intro-seen", "1");
      if (ok) localStorage.setItem("lok-spoilers-ok", "1");
    } catch {}
  }, spoilers);
}
