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

/**
 * Accept the spoiler gate up front unless a test wants it. Unless `music` is set, the
 * visitor has turned the soundtrack off before: a playing track keeps a media
 * connection open, so pages would never reach "network idle".
 */
export async function returningVisitor(page: Page, { spoilers = true, music = false } = {}) {
  await page.addInitScript(
    ({ ok, music }) => {
      try {
        if (ok) localStorage.setItem("lok-spoilers-ok", "1");
        if (!music && !sessionStorage.getItem("lok-test-init")) {
          sessionStorage.setItem("lok-test-init", "1");
          localStorage.setItem("lok-music-pref", "off");
        }
      } catch {}
    },
    { ok: spoilers, music },
  );
}
