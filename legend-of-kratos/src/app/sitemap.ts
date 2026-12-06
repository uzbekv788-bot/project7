import type { MetadataRoute } from "next";
import { characters } from "@/data/characters";
import { realms } from "@/data/norse-map";
import { href, locales } from "@/lib/i18n";
import { siteUrl, staticRoutes } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [...staticRoutes, ...characters.map((c) => `/characters/${c.id}`), ...realms.map((r) => `/realms/${r.id}`)];
  return paths.flatMap((p) =>
    locales.map((l) => ({
      url: `${siteUrl}${href(l, p)}`,
      changeFrequency: "monthly" as const,
      priority: p === "/" ? 1 : p.split("/").length > 2 ? 0.6 : 0.8,
      alternates: { languages: Object.fromEntries(locales.map((x) => [x, `${siteUrl}${href(x, p)}`])) },
    })),
  );
}
