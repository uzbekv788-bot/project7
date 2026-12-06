import { discountFor, maxScoreAt } from "./engine";

/** Letters and digits that can't be confused when read aloud or over the phone */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const PROMO_RE = /^USTA(5|10|15)-[A-HJ-NP-Z2-9]{5}$/;

export function makePromoCode(discount: number, random: (n: number) => Uint8Array): string {
  const bytes = random(5);
  let tail = "";
  for (const b of bytes) tail += ALPHABET[b % ALPHABET.length];
  return `USTA${discount}-${tail}`;
}

export const normalizePromo = (v: string) => v.trim().toUpperCase().replace(/\s+/g, "");

export type PromoClaim = { score: number; seconds: number };

/**
 * Discount for a finished run, or an error when the run is impossible:
 * the score can't exceed what perfect driving gives in that time.
 */
export function judgeRun({ score, seconds }: PromoClaim): { discount: number } | { error: string } {
  if (!Number.isFinite(score) || !Number.isFinite(seconds) || score < 0 || seconds <= 0) {
    return { error: "Неверные данные игры" };
  }
  if (seconds > 60 * 30) return { error: "Слишком долгая игра" };
  if (score > maxScoreAt(seconds) * 1.02 + 5)
    return { error: "Результат не сходится со временем игры" };
  const discount = discountFor(score);
  if (!discount) return { error: "Для скидки нужно набрать больше очков" };
  return { discount };
}

/** Client-side memory of the best code won on this device */
export const PROMO_STORAGE_KEY = "usta-gift-promo";
export type SavedPromo = { code: string; discount: number };

export function loadPromo(): SavedPromo | null {
  try {
    const raw = localStorage.getItem(PROMO_STORAGE_KEY);
    const v = raw ? (JSON.parse(raw) as SavedPromo) : null;
    return v && PROMO_RE.test(v.code) ? v : null;
  } catch {
    return null;
  }
}

export function savePromo(p: SavedPromo) {
  try {
    localStorage.setItem(PROMO_STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new CustomEvent("usta:promo", { detail: p }));
}
