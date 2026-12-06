export const locales = ["ru", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ru";

/** A bilingual string. Every piece of content on the site is stored as one. */
export type L = { ru: string; en: string };

export function isLocale(v: string | undefined | null): v is Locale {
  return v === "ru" || v === "en";
}

export function tr(value: L | string | undefined, locale: Locale): string {
  if (value === undefined) return "";
  if (typeof value === "string") return value;
  return value[locale] ?? value.en;
}

/** Build a localized href. Paths are written without the locale prefix and may carry ?query and #hash. */
export function href(locale: Locale, path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  const [beforeHash, hash] = clean.split("#");
  const [p, query] = beforeHash.split("?");
  const withSlash = p.endsWith("/") ? p : `${p}/`;
  return `/${locale}${withSlash === "//" ? "/" : withSlash}${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`;
}

/** Swap the locale segment of a pathname, preserving the rest of the route. */
export function switchLocalePath(pathname: string, to: Locale): string {
  const parts = pathname.split("/");
  if (isLocale(parts[1])) parts[1] = to;
  else parts.splice(1, 0, to);
  const out = parts.join("/");
  return out.endsWith("/") ? out : `${out}/`;
}
