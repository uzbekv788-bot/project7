"use client";

import { PLATFORM_META } from "@/lib/platforms";
import type { Platform } from "@/lib/types";
import { useApp } from "@/providers/AppProvider";

export type ImageStatus = "off" | "loading" | "done" | "error";

interface Props {
  platform: Platform;
  text: string;
  hashtags: string[];
  image?: string;
  imageStatus?: ImageStatus;
}

const FOOTER: Record<Platform, string[]> = {
  instagram: ["♡ 128", "💬 24", "↗"],
  telegram: ["👁 1.2K", "🔥 56", "↗"],
  vk: ["♡ 87", "💬 12", "↻ 9", "👁 2.4K"],
  tiktok: ["♡ 4.1K", "💬 210", "↗ 98"],
  x: ["💬 8", "↻ 15", "♡ 64", "📊 3.2K"],
};

const ASPECT: Record<Platform, string> = {
  instagram: "4 / 5",
  telegram: "16 / 9",
  vk: "1 / 1",
  tiktok: "9 / 16",
  x: "16 / 9",
};

/** Platforms where the media sits above the caption (Instagram, TikTok); others show it under the text. */
const MEDIA_FIRST: Platform[] = ["instagram", "tiktok"];

function Media({ platform, image, status }: { platform: Platform; image?: string; status: ImageStatus }) {
  const { t } = useApp();
  if (status === "off" && platform !== "instagram") return null;
  const narrow = platform === "tiktok" || platform === "vk" || platform === "instagram";
  const box = `relative mx-auto w-full overflow-hidden rounded-[10px] ${narrow ? "max-w-[360px]" : ""}`;
  const style = { aspectRatio: ASPECT[platform] };

  if (status === "loading") {
    return (
      <div className={box} style={style} data-testid="image-loading" aria-busy="true">
        <div className="shimmer absolute inset-0" />
        <span className="text-muted absolute inset-0 grid place-items-center text-sm font-semibold">
          🖼 {t("image.loading")}
        </span>
      </div>
    );
  }
  if (status === "done" && image) {
    return (
      <div className={box} style={style}>
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL from Gemini */}
        <img
          src={image}
          alt={t("image.alt")}
          data-testid="post-image"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }
  return (
    <div
      aria-hidden="true"
      className={`${box} grid place-items-center text-5xl text-white`}
      style={{ ...style, background: "var(--gradient)" }}
    >
      ✦
    </div>
  );
}

export function PostPreview({ platform, text, hashtags, image, imageStatus = "off" }: Props) {
  const { t } = useApp();
  const meta = PLATFORM_META[platform];
  const isTelegram = platform === "telegram";
  const mediaFirst = MEDIA_FIRST.includes(platform);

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

      {mediaFirst && (
        <div className="px-4">
          <Media platform={platform} image={image} status={imageStatus} />
        </div>
      )}

      <div className="px-4 py-3">
        <p data-testid="post-text" className="text-[15px] leading-relaxed whitespace-pre-wrap">
          {text}
        </p>
        {hashtags.length > 0 && (
          <p
            data-testid="post-hashtags"
            className="mt-3 text-sm font-semibold break-words"
            style={{ color: "var(--accent)" }}
          >
            {hashtags.join(" ")}
          </p>
        )}
      </div>

      {!mediaFirst && imageStatus !== "off" && (
        <div className="px-4 pb-3">
          <Media platform={platform} image={image} status={imageStatus} />
        </div>
      )}

      <footer className="text-muted flex gap-5 border-t border-[var(--glass-border)] px-4 py-2.5 text-sm">
        {FOOTER[platform].map((f) => (
          <span key={f}>{f}</span>
        ))}
      </footer>
    </article>
  );
}
