const rtfCache = new Map<string, Intl.RelativeTimeFormat>();

export function relativeTime(ts: number, now = Date.now(), locale = "ru"): string {
  let rtf = rtfCache.get(locale);
  if (!rtf) {
    rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    rtfCache.set(locale, rtf);
  }
  const diff = (ts - now) / 1000;
  const abs = Math.abs(diff);
  if (abs < 45) return locale.startsWith("ru") ? "только что" : "just now";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 7) return rtf.format(Math.round(diff / 86400), "day");
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: new Date(ts).getFullYear() === new Date(now).getFullYear() ? undefined : "numeric",
  }).format(ts);
}

export function dateTime(ts: number, locale = "ru"): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(ts);
}

export function bytes(n: number): string {
  if (n < 1024) return `${n} Б`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} КБ`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1).replace(".", ",")} МБ`;
  return `${(n / 1024 ** 3).toFixed(1).replace(".", ",")} ГБ`;
}

/** Russian plural: plural(5, ["слайд", "слайда", "слайдов"]). */
export function plural(n: number, forms: [string, string, string]): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return forms[0];
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
  return forms[2];
}
