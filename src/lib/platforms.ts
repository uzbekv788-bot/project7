import type { Platform } from "./types";

export const PLATFORM_META: Record<
  Platform,
  { name: string; limit: number; icon: string; color: string }
> = {
  instagram: { name: "Instagram", limit: 2200, icon: "📸", color: "#E1306C" },
  telegram: { name: "Telegram", limit: 4096, icon: "✈️", color: "#2AABEE" },
  vk: { name: "VK", limit: 3000, icon: "💬", color: "#0077FF" },
  tiktok: { name: "TikTok", limit: 2200, icon: "🎵", color: "#111111" },
  x: { name: "X", limit: 280, icon: "𝕏", color: "#000000" },
};
