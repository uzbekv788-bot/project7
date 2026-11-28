import { DEFAULT_PALETTE } from "./coverSpec";
import type { CoverSpec, Platform } from "./types";

export const COVER_SIZE: Record<Platform, [number, number]> = {
  instagram: [1080, 1350],
  tiktok: [1080, 1920],
  vk: [1080, 1080],
  telegram: [1280, 720],
  x: [1280, 720],
};

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Small deterministic PRNG so "new image" gives a different but stable layout per seed. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws an AI-designed cover (palette, emoji, headline) and returns a PNG data URL. */
export async function renderCover(
  spec: CoverSpec | undefined,
  platform: Platform,
  seed = 1,
): Promise<string> {
  const [w, h] = COVER_SIZE[platform];
  const palette = spec?.palette?.length === 3 ? spec.palette : DEFAULT_PALETTE;
  const [c1, c2, accent] = palette;
  const emojis = spec?.emojis?.length ? spec.emojis : ["✨"];
  const headline = spec?.headline ?? "";
  const rand = rng(seed * 2654435761);

  try {
    await Promise.all([document.fonts?.load("800 80px Manrope"), document.fonts?.load("600 40px Manrope")]);
  } catch {
    /* font loading is optional */
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  // Background gradient
  const angle = rand() * Math.PI * 2;
  const bg = ctx.createLinearGradient(
    w / 2 - (Math.cos(angle) * w) / 2,
    h / 2 - (Math.sin(angle) * h) / 2,
    w / 2 + (Math.cos(angle) * w) / 2,
    h / 2 + (Math.sin(angle) * h) / 2,
  );
  bg.addColorStop(0, c1);
  bg.addColorStop(1, c2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft glowing blobs
  for (let i = 0; i < 4; i++) {
    const r = Math.min(w, h) * (0.25 + rand() * 0.35);
    const x = rand() * w;
    const y = rand() * h;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, i % 2 ? accent : c2);
    g.addColorStop(1, "transparent");
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.globalAlpha = 1;

  // Dot pattern
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  const step = Math.round(Math.min(w, h) / 22);
  for (let y = step / 2; y < h; y += step) {
    for (let x = step / 2; x < w; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Accent rings
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = Math.max(4, Math.min(w, h) * 0.008);
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(rand() * w, rand() * h, Math.min(w, h) * (0.12 + rand() * 0.2), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const landscape = w > h;
  const textDark = luminance(c1) > 0.5 && luminance(c2) > 0.5;
  const textColor = textDark ? "#111827" : "#ffffff";

  // Emoji composition
  const main = emojis[0];
  const mainSize = Math.min(w, h) * (landscape ? 0.36 : 0.32);
  const emojiCx = landscape ? w * 0.74 : w / 2;
  const emojiCy = landscape ? h / 2 : h * (headline ? 0.36 : 0.5);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  // Halo behind the main emoji
  const halo = ctx.createRadialGradient(emojiCx, emojiCy, 0, emojiCx, emojiCy, mainSize * 0.9);
  halo.addColorStop(0, "rgba(255,255,255,0.35)");
  halo.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(emojiCx - mainSize, emojiCy - mainSize, mainSize * 2, mainSize * 2);
  ctx.font = `${mainSize}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.fillText(main, emojiCx, emojiCy);
  emojis.slice(1).forEach((e, i) => {
    const size = mainSize * 0.42;
    const dx = (i === 0 ? -1 : 1) * mainSize * 0.78;
    const dy = (i === 0 ? -1 : 1) * mainSize * 0.45;
    ctx.save();
    ctx.translate(emojiCx + dx, emojiCy + dy);
    ctx.rotate((i === 0 ? -1 : 1) * (0.15 + rand() * 0.2));
    ctx.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.fillText(e, 0, 0);
    ctx.restore();
  });

  // Headline
  if (headline) {
    ctx.shadowColor = textDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = textColor;
    const maxWidth = landscape ? w * 0.5 : w * 0.82;
    let fontSize = Math.round(Math.min(w, h) * (landscape ? 0.1 : 0.095));
    let lines: string[] = [];
    for (; fontSize > 36; fontSize -= 4) {
      ctx.font = `800 ${fontSize}px Manrope, "Segoe UI", system-ui, sans-serif`;
      lines = wrapLines(ctx, headline, maxWidth);
      if (lines.length <= (landscape ? 4 : 3)) break;
    }
    const lineHeight = fontSize * 1.15;
    const blockH = lines.length * lineHeight;
    const x = landscape ? w * 0.08 : w / 2;
    const top = landscape ? h / 2 - blockH / 2 : h * 0.66;
    ctx.textAlign = landscape ? "left" : "center";
    ctx.textBaseline = "top";
    lines.forEach((l, i) => ctx.fillText(l, x, top + i * lineHeight));

    // Accent underline
    ctx.shadowBlur = 0;
    ctx.fillStyle = accent;
    const barW = Math.min(maxWidth * 0.35, 220);
    const barX = landscape ? x : w / 2 - barW / 2;
    ctx.fillRect(barX, top + blockH + fontSize * 0.35, barW, Math.max(8, fontSize * 0.12));
  }

  return canvas.toDataURL("image/png");
}
