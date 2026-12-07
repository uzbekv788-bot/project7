import { isLocale, locales } from "@/lib/i18n";
import { buildSearchIndex } from "@/lib/search-index";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const l = isLocale(locale) ? locale : "ru";
  return Response.json(buildSearchIndex(l));
}
