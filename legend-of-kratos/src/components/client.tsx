"use client";

import { setStoredFlag, useStoredFlag } from "@/lib/client-hooks";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Fades content in when it scrolls into view. Content is visible without JS and with reduced motion. */
export function Reveal({ children, className = "", delay = 0, as: Tag = "div" }: { children: ReactNode; className?: string; delay?: number; as?: "div" | "section" | "li" | "article" }) {
  const ref = useRef<HTMLElement>(null);
  const [armed, setArmed] = useState(false);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) return; // already visible: no animation
    setArmed(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ref={ref as any}
      className={`${armed ? "reveal" : ""} ${inView ? "is-in" : ""} ${className}`}
      style={armed && delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  );
}

/** Thin progress bar under the header showing how far the page has been read. */
export function ReadingProgress({ label }: { label: string }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const h = document.documentElement;
        const max = h.scrollHeight - h.clientHeight;
        setP(max > 0 ? Math.min(1, Math.max(0, h.scrollTop / max)) : 0);
      });
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(p * 100)}
      className="fixed inset-x-0 z-[51] h-[2px] bg-transparent"
      style={{ top: "var(--header-h)" }}
    >
      <div className="h-full origin-left bg-gradient-to-r from-crimson via-ember to-gold-bright" style={{ transform: `scaleX(${p})` }} />
    </div>
  );
}

const SPOILER_KEY = "lok-spoilers-ok";

/** Blurs and blocks spoiler content until the reader accepts. The choice is remembered. */
export function SpoilerGate({
  title,
  body,
  accept,
  remember,
  children,
}: {
  title: string;
  body: string;
  accept: string;
  remember: string;
  children: ReactNode;
}) {
  const ok = useStoredFlag(SPOILER_KEY);
  if (ok) return <>{children}</>;
  return (
    <div className="relative">
      <div aria-hidden inert className="pointer-events-none max-h-[70vh] select-none overflow-hidden opacity-60 blur-md">
        {children}
      </div>
      <div className="absolute inset-0 z-10 flex items-start justify-center bg-gradient-to-b from-obsidian/40 via-obsidian/85 to-obsidian px-4 pt-16">
        <div role="alertdialog" aria-labelledby="spoiler-title" aria-describedby="spoiler-body" className="panel max-w-lg p-8 text-center">
          <svg viewBox="0 0 48 48" width="40" height="40" className="mx-auto text-ember" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <path d="M24 5 44 41H4z" strokeLinejoin="round" />
            <path d="M24 19v10M24 34v.5" strokeLinecap="round" />
          </svg>
          <h2 id="spoiler-title" className="mt-4 font-display text-3xl text-marble">
            {title}
          </h2>
          <p id="spoiler-body" className="mt-3 text-marble-dim">
            {body}
          </p>
          <button
            type="button"
            className="btn btn-primary mt-6"
            disabled={ok === null}
            onClick={() => setStoredFlag(SPOILER_KEY)}
          >
            {accept}
          </button>
          <p className="mt-3 font-sans text-xs text-ash">{remember}</p>
        </div>
      </div>
    </div>
  );
}

/** Sticky chapter list with the current chapter highlighted (scroll-spy). */
export function ChapterNav({ items, label }: { items: { id: string; label: string; sub?: string }[]; label: string }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);
  return (
    <nav aria-label={label} className="font-sans">
      <p className="eyebrow mb-4">{label}</p>
      <ol className="space-y-0.5 border-l border-gold/15">
        {items.map((i, n) => {
          const on = i.id === active;
          return (
            <li key={i.id}>
              <a
                href={`#${i.id}`}
                aria-current={on ? "location" : undefined}
                className={`-ml-px flex gap-3 border-l-2 py-1.5 pl-4 pr-2 text-[0.82rem] leading-snug transition-colors ${
                  on ? "border-gold-bright text-gold-bright" : "border-transparent text-marble-dim hover:text-marble"
                }`}
              >
                <span className="w-5 shrink-0 tabular-nums text-ash">{String(n + 1).padStart(2, "0")}</span>
                <span>
                  {i.label}
                  {i.sub && <span className="block text-[0.72rem] text-ash">{i.sub}</span>}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ---------- Recently viewed characters ---------- */
const RECENT_KEY = "lok-recent";
type Recent = { id: string; name: { ru: string; en: string } };

export function TrackView({ id, name }: Recent) {
  useEffect(() => {
    try {
      const list: Recent[] = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
      const next = [{ id, name }, ...list.filter((r) => r.id !== id)].slice(0, 8);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event("lok:recent"));
    } catch {}
  }, [id, name]);
  return null;
}

export function RecentlyViewed({ locale, title, exclude, basePath }: { locale: "ru" | "en"; title: string; exclude?: string; basePath: string }) {
  const [list, setList] = useState<Recent[]>([]);
  useEffect(() => {
    const read = () => {
      try {
        setList(JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"));
      } catch {}
    };
    read();
    window.addEventListener("lok:recent", read);
    return () => window.removeEventListener("lok:recent", read);
  }, []);
  const items = list.filter((r) => r.id !== exclude).slice(0, 6);
  if (!items.length) return null;
  return (
    <section aria-label={title} className="mt-10">
      <p className="eyebrow mb-3">{title}</p>
      <ul className="flex flex-wrap gap-2">
        {items.map((r) => (
          <li key={r.id}>
            <Link href={`${basePath}${r.id}/`} className="chip">
              {r.name[locale]}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
