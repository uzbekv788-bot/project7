"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { audio } from "@/lib/audio";
import { updateSettings, useSettings, useText } from "@/lib/storage";
import { LANGS } from "@/lib/types";
import SettingsDialog from "./SettingsDialog";

const NAV = ["forge", "quiz", "characters", "realms"] as const;

export default function Header() {
  const path = usePathname();
  const s = useSettings();
  const { t } = useText();
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <a href="#main" className="btn btn-gold sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">{t.skip}</a>
      <header className="fixed inset-x-0 top-0 z-30 flex flex-wrap items-center gap-x-2 bg-gradient-to-b from-ink via-ink/80 to-transparent max-sm:via-ink max-sm:via-80% px-4 pb-4 pt-2 sm:gap-x-6 sm:px-8 sm:pt-3">
        <Link href="/" className="font-display text-xl font-bold sm:text-2xl tracking-tight" aria-label={t.homeLabel}>
          <span className="text-ember">Ash</span><span className="text-ice">frost</span>
        </Link>
        <nav aria-label={t.mainNav} className="order-last flex w-full justify-between text-base sm:order-none sm:w-auto sm:gap-6 sm:text-lg">
          {NAV.map((id) => (
            <Link key={id} href={`/${id}`} aria-current={path === `/${id}` ? "page" : undefined} onClick={() => audio.play("open")}
              className="py-2 text-dust underline-offset-8 transition-colors hover:text-bone aria-[current=page]:text-gold aria-[current=page]:underline">{t.nav[id]}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center text-sm sm:gap-1 sm:text-lg">
          <div role="group" aria-label={t.language} className="flex">
            {LANGS.map((l) => (
              <button key={l} lang={l} aria-label={l === "en" ? "English" : "Русский"} aria-pressed={s.lang === l} onClick={() => { audio.play("select"); updateSettings({ lang: l }); }}
                className="px-1.5 py-2 font-bold uppercase text-dust hover:text-bone aria-pressed:text-gold">{l}</button>
            ))}
          </div>
          <button className="px-2 py-2 text-dust hover:text-bone sm:px-3" data-music aria-pressed={s.music} onClick={() => updateSettings({ music: !s.music, ...(s.music ? {} : { muted: false }) })}>
            {t.music(s.music)}
          </button>
          <button className="px-2 py-2 text-dust hover:text-bone sm:px-3" onClick={() => { audio.play("open"); dialog.current?.showModal(); }}>{t.settings.title}</button>
        </div>
      </header>
      <SettingsDialog ref={dialog} />
    </>
  );
}
