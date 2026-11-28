"use client";

import { useApp } from "@/providers/AppProvider";

export function Hero() {
  const { t } = useApp();
  return (
    <section className="mx-auto max-w-3xl px-4 pt-14 pb-8 text-center sm:pt-20">
      <span className="glass inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold">
        <span className="h-2 w-2 rounded-full" style={{ background: "var(--gradient)" }} />
        {t("hero.badge")}
      </span>
      <h1 className="mt-5 text-4xl leading-tight font-extrabold tracking-tight sm:text-6xl">
        <span className="text-gradient">{t("hero.title")}</span>
      </h1>
      <p className="text-muted mx-auto mt-4 max-w-xl text-base sm:text-lg">{t("hero.subtitle")}</p>
      <a href="#generator" className="btn btn-primary mt-8 px-6 py-3 text-base">
        {t("hero.cta")} →
      </a>
    </section>
  );
}
