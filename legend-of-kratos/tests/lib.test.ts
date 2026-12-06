import { describe, expect, it } from "vitest";
import { href, switchLocalePath, tr } from "@/lib/i18n";
import { normalize, searchEntries } from "@/lib/search";
import { buildSearchIndex } from "@/lib/search-index";

describe("i18n helpers", () => {
  it("builds localized hrefs with trailing slash, query and hash", () => {
    expect(href("ru", "/")).toBe("/ru/");
    expect(href("en", "/history")).toBe("/en/history/");
    expect(href("en", "/history#ashes")).toBe("/en/history/#ashes");
    expect(href("ru", "/timeline?game=gow3")).toBe("/ru/timeline/?game=gow3");
  });
  it("switches the locale segment and keeps the route", () => {
    expect(switchLocalePath("/ru/characters/zeus/", "en")).toBe("/en/characters/zeus/");
    expect(switchLocalePath("/en", "ru")).toBe("/ru/");
  });
  it("picks the requested language and passes plain strings through", () => {
    expect(tr({ ru: "Спарта", en: "Sparta" }, "ru")).toBe("Спарта");
    expect(tr({ ru: "Спарта", en: "Sparta" }, "en")).toBe("Sparta");
    expect(tr("plain", "en")).toBe("plain");
    expect(tr(undefined, "ru")).toBe("");
  });
});

describe("search", () => {
  it("normalizes accents and ё", () => {
    expect(normalize("Ёрмунганд")).toBe("ермунганд");
    expect(normalize("Mímir Þór")).toBe("mimir thor");
  });
  for (const locale of ["ru", "en"] as const) {
    it(`${locale} index links stay inside the locale and find characters in both languages`, () => {
      const index = buildSearchIndex(locale);
      expect(index.length).toBeGreaterThan(100);
      for (const e of index) expect(e.h.startsWith(`/${locale}/`), e.h).toBe(true);
      expect(searchEntries(index, "Athena")[0].h).toBe(`/${locale}/characters/athena/`);
      expect(searchEntries(index, "Афина")[0].h).toBe(`/${locale}/characters/athena/`);
      expect(searchEntries(index, "jormungandr").length).toBeGreaterThan(0);
    });
  }
});
