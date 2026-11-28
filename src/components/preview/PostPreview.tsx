"use client";

import { PLATFORM_META } from "@/lib/platforms";
import type { Platform } from "@/lib/types";
import { useApp } from "@/providers/AppProvider";

interface Props {
  platform: Platform;
  text: string;
  hashtags: string[];
}

const FOOTER: Record<Platform, string[]> = {
  instagram: ["♡ 128", "💬 24", "↗"],
  telegram: ["👁 1.2K", "🔥 56", "↗"],
  vk: ["♡ 87", "💬 12", "↻ 9", "👁 2.4K"],
  tiktok: ["♡ 4.1K", "💬 210", "↗ 98"],
  x: ["💬 8", "↻ 15", "♡ 64", "📊 3.2K"],
};

export function PostPreview({ platform, text, hashtags }: Props) {
  const { t } = useApp();
  const meta = PLATFORM_META[platform];
  const isTelegram = platform === "telegram";

  return (
    <article
      data-testid="post-preview"
      className={`glass-strong overflow-hidden ${isTelegram ? "rounded-[12px_12px_12px_4px]" : ""}`}
    >
      <header className="flex items-center gap-3 px-4 py-3">
        <span
          aria-hidden="true"
          className="grid h-10 w-10 place-items-center rounded-full p-[2px]"
          style={{ background: platform === "instagram" ? "var(--gradient)" : meta.color }}
        >
          <span className="grid h-full w-full place-items-center rounded-full bg-[var(--bg)] text-sm font-bold">
            S
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">
            {platform === "x" ? `SMM Spark @${t("preview.you")}` : t("preview.you")}
          </p>
          <p className="text-muted text-xs">
            {meta.name} · {t("preview.now")}
          </p>
        </div>
        <span className="text-lg" aria-hidden="true">
          {meta.icon}
        </span>
      </header>

      {platform === "instagram" && (
        <div
          aria-hidden="true"
          className="mx-4 grid aspect-[4/3] place-items-center rounded-[10px] text-5xl text-white"
          style={{ background: "var(--gradient)" }}
        >
          ✦
        </div>
      )}

      <div className="px-4 py-3">
        <p data-testid="post-text" className="text-[15px] leading-relaxed whitespace-pre-wrap">
          {text}
        </p>
        {hashtags.length > 0 && (
          <p
            data-testid="post-hashtags"
            className="mt-3 text-sm font-semibold"
            style={{ color: "var(--accent)" }}
          >
            {hashtags.join(" ")}
          </p>
        )}
      </div>

      <footer className="text-muted flex gap-5 border-t border-[var(--glass-border)] px-4 py-2.5 text-sm">
        {FOOTER[platform].map((f) => (
          <span key={f}>{f}</span>
        ))}
      </footer>
    </article>
  );
}
