import Link from "next/link";
import type { ReactNode } from "react";
import { gameById } from "@/data/games";
import type { GameId, Outcome } from "@/data/types";
import { getDictionary } from "@/lib/dictionary";
import { href, type Locale } from "@/lib/i18n";
import { Sigil } from "./Sigil";
import type { SigilKey } from "@/data/types";

/** Page header used by every inner page: eyebrow, title, lede, optional sigil and children. */
export function PageHero({
  eyebrow,
  title,
  lede,
  sigil,
  tone = "greek",
  children,
}: {
  eyebrow: string;
  title: string;
  lede?: string;
  sigil?: SigilKey;
  tone?: "greek" | "norse" | "both";
  children?: ReactNode;
}) {
  const glow =
    tone === "norse"
      ? "radial-gradient(70% 90% at 80% 0%, rgba(156,195,213,.16), transparent 60%)"
      : tone === "both"
        ? "radial-gradient(60% 90% at 15% 0%, rgba(224,112,42,.16), transparent 60%), radial-gradient(60% 90% at 90% 0%, rgba(156,195,213,.14), transparent 60%)"
        : "radial-gradient(70% 90% at 20% 0%, rgba(224,112,42,.16), transparent 60%)";
  return (
    <header className="grain vignette relative overflow-hidden border-b border-gold/10 pb-14 pt-[calc(var(--header-h)+4.5rem)] sm:pb-20">
      <div aria-hidden className="absolute inset-0" style={{ background: glow }} />
      {sigil && (
        <Sigil
          name={sigil}
          size={420}
          className={`pointer-events-none absolute -right-16 -top-6 hidden opacity-[0.05] md:block ${tone === "norse" ? "text-frost" : "text-gold"}`}
        />
      )}
      <div className="container-wide relative z-[2]">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-4 max-w-4xl font-display text-[clamp(2.6rem,6.5vw,5.5rem)] leading-[0.98] text-marble">{title}</h1>
        {lede && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-marble-dim sm:text-xl">{lede}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </header>
  );
}

export function SectionTitle({ eyebrow, title, id, lede }: { eyebrow?: string; title: string; id?: string; lede?: string }) {
  return (
    <div className="mb-10">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id={id} className="mt-3 font-display text-[clamp(2rem,4vw,3.25rem)] leading-tight text-marble">
        {title}
      </h2>
      {lede && <p className="mt-3 max-w-2xl text-marble-dim">{lede}</p>}
      <div className="gold-rule mt-6 max-w-xs" />
    </div>
  );
}

export function GameTag({ id, locale, link = false }: { id: GameId; locale: Locale; link?: boolean }) {
  const g = gameById[id];
  if (!g) return null;
  const tone = g.era === "norse" ? "border-frost/30 text-frost" : "border-gold/30 text-gold";
  const cls = `inline-flex items-center gap-1.5 border px-2 py-0.5 font-sans text-[0.7rem] font-semibold tracking-wide ${tone}`;
  const inner = (
    <>
      {g.short}
      <span className="opacity-60">{g.year}</span>
    </>
  );
  return link ? (
    <Link href={`${href(locale, "/timeline")}?game=${id}`} className={`${cls} hover:bg-gold/10`}>
      {inner}
    </Link>
  ) : (
    <span className={cls}>{inner}</span>
  );
}

const outcomeTone: Record<Outcome, string> = {
  killed: "border-blood/60 bg-crimson/25 text-[#f0a39b]",
  defeated: "border-ember/50 bg-ember/10 text-ember",
  fought: "border-gold/40 bg-gold/10 text-gold-bright",
  encountered: "border-marble-dim/30 text-marble-dim",
  ally: "border-rune/40 bg-rune/10 text-rune",
  family: "border-gold/40 text-gold-bright",
  killedByOther: "border-ash/50 text-marble-dim",
  survived: "border-frost/40 text-frost",
};

export function OutcomeBadge({ outcome, locale }: { outcome: Outcome; locale: Locale }) {
  const d = getDictionary(locale);
  return (
    <span className={`inline-flex items-center border px-2 py-0.5 font-sans text-[0.7rem] font-bold uppercase tracking-[0.12em] ${outcomeTone[outcome]}`}>
      {d.outcomes[outcome]}
    </span>
  );
}

export function EraBadge({ era, locale }: { era: "greek" | "norse" | "transition" | "both"; locale: Locale }) {
  const d = getDictionary(locale);
  const label = era === "both" ? (locale === "ru" ? "Обе эпохи" : "Both eras") : d.ui[era];
  const tone = era === "norse" ? "text-frost" : era === "transition" || era === "both" ? "text-parchment" : "text-gold";
  return <span className={`label text-[0.66rem] ${tone}`}>{label}</span>;
}

/** Small "ⓘ" note used for accuracy disclaimers. */
export function Note({ children, tone = "gold" }: { children: ReactNode; tone?: "gold" | "frost" }) {
  return (
    <div className={`flex gap-3 border-l-2 px-4 py-3 font-sans text-sm leading-relaxed ${tone === "frost" ? "border-frost/60 bg-frost/5 text-ice/90" : "border-gold/60 bg-gold/5 text-parchment"}`}>
      <svg viewBox="0 0 20 20" width="16" height="16" className="mt-0.5 shrink-0" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="10" cy="10" r="8" />
        <path d="M10 9v5M10 6.2v.1" strokeLinecap="round" />
      </svg>
      <div>{children}</div>
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumbs" className="font-sans text-xs text-ash">
      <ol className="flex flex-wrap items-center gap-2">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-2">
            {it.href ? (
              <Link href={it.href} className="hover:text-gold-bright">
                {it.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-marble-dim">
                {it.label}
              </span>
            )}
            {i < items.length - 1 && <span aria-hidden>/</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
