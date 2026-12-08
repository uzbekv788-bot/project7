import "server-only";
import { defaultSiteData } from "./defaults";
import type { SiteData } from "./types";
import { hasDatabase } from "@/lib/db/client";
import { getSettings, listReviews, listServices } from "@/lib/db/repo";

/** Site content from Neon; falls back to built-in defaults when the DB is unavailable */
export async function getSiteData(): Promise<SiteData> {
  if (!hasDatabase()) return defaultSiteData;
  try {
    const [settings, services, reviews] = await Promise.all([
      getSettings(),
      listServices(true),
      listReviews(true),
    ]);
    return { settings, services, reviews };
  } catch (e) {
    console.error("getSiteData: database unavailable, using defaults", e);
    return defaultSiteData;
  }
}
