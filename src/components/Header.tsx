"use client";

import { useApp } from "@/providers/AppProvider";

export function Header() {
  const { t, theme, toggleTheme, lang, setLang } = useApp();
  return (
    <header className="sticky top-0 z-20 px-4 pt-4">
      <div className="glass mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <a href="#" className="flex items-center gap-2 text-lg font-extrabold">
          <span
            aria-hidden="true"
            className="grid h-8 w-8 place-items-center rounded-[10px] text-white"
            style={{ background: "var(--gradient)" }}
          >
            ✦
          </span>
          <span className="whitespace-nowrap">{t("brand")}</span>
        </a>
        <div className="flex items-center gap-2">
          <a href="#history" className="btn btn-ghost hidden px-3 py-2 text-sm sm:inline-flex">
            {t("nav.history")}
          </a>
          <button
            type="button"
            className="btn btn-ghost px-3 py-2 text-sm"
            onClick={() => setLang(lang === "ru" ? "en" : "ru")}
            aria-label={t("lang.toggle")}
            data-testid="lang-toggle"
          >
            {lang === "ru" ? "EN" : "RU"}
          </button>
          <button
            type="button"
            className="btn btn-ghost px-3 py-2"
            onClick={toggleTheme}
            aria-label={t("theme.toggle")}
            title={theme === "dark" ? t("theme.light") : t("theme.dark")}
            data-testid="theme-toggle"
          >
            <span aria-hidden="true">{theme === "dark" ? "☀️" : "🌙"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
