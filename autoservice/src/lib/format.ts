const NBSP = " ";

/** 350000 → "350 000" with non-breaking spaces */
export function formatNumber(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  return sign + String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

/** 350000 → "350 000 сум" */
export function formatSum(value: number): string {
  return `${formatNumber(value)}${NBSP}сум`;
}

/** Price of a service: fixed, "от …" or a range */
export function formatPrice(from: number, to?: number | null): string {
  if (to && to > from) return `${formatNumber(from)}–${formatNumber(to)}${NBSP}сум`;
  return formatSum(from);
}

export function formatPriceFrom(from: number, to?: number | null, isFrom = true): string {
  if (to && to > from) return formatPrice(from, to);
  return isFrom ? `от${NBSP}${formatSum(from)}` : formatSum(from);
}

/** Uzbek operator and city codes that follow +998 */
const UZ_CODES = new Set([
  "20",
  "33",
  "50",
  "55",
  "61",
  "62",
  "65",
  "66",
  "67",
  "69",
  "70",
  "71",
  "72",
  "73",
  "74",
  "75",
  "76",
  "77",
  "78",
  "79",
  "88",
  "90",
  "91",
  "93",
  "94",
  "95",
  "97",
  "98",
  "99",
]);

/** Returns the 9 national digits (XX XXX XX XX) or the digits typed so far */
export function phoneDigits(input: string): string {
  let digits = input.replace(/\D/g, "");
  // "+998" prefix, possibly twice when a full number is pasted after the auto-filled prefix
  if (digits.startsWith("998")) {
    digits = digits.slice(3);
    while (digits.startsWith("998") && digits.length > 9) digits = digits.slice(3);
  } else if (digits.startsWith("8") && digits.length > 9) digits = digits.slice(1);
  return digits.slice(0, 9);
}

export function isValidUzPhone(input: string): boolean {
  const digits = phoneDigits(input);
  return digits.length === 9 && UZ_CODES.has(digits.slice(0, 2));
}

/** "901234567" → "+998 90 123-45-67"; partial input is formatted as far as it goes */
export function formatPhoneUz(input: string): string {
  const d = phoneDigits(input);
  if (!d) return "";
  let out = "+998 " + d.slice(0, 2);
  if (d.length > 2) out += " " + d.slice(2, 5);
  if (d.length > 5) out += "-" + d.slice(5, 7);
  if (d.length > 7) out += "-" + d.slice(7, 9);
  return out;
}

/** For tel: links */
export function phoneHref(input: string): string {
  return `tel:+998${phoneDigits(input)}`;
}

/** "01A777AA" → { region: "01", rest: "A 777 AA" } — Uzbek private plate format */
export function splitPlate(plate: string): { region: string; rest: string } {
  const clean = plate.toUpperCase().replace(/\s+/g, "");
  const m = clean.match(/^(\d{2})([A-Z])(\d{3})([A-Z]{2})$/);
  if (m) return { region: m[1], rest: `${m[2]} ${m[3]} ${m[4]}` };
  const m2 = clean.match(/^(\d{2})(\d{3})([A-Z]{3})$/);
  if (m2) return { region: m2[1], rest: `${m2[2]} ${m2[3]}` };
  return { region: clean.slice(0, 2), rest: clean.slice(2) };
}

export function formatDateTime(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Tashkent",
  });
}

/** Binds short Russian words to the next word with a non-breaking space */
export function typo(text: string): string {
  return text.replace(
    /(^|[\s(«])((?:в|во|и|к|ко|с|со|о|об|у|а|но|на|по|за|из|от|до|не|ни|для|без|при|что)) /giu,
    `$1$2${NBSP}`,
  );
}
