import "server-only";
import { defaultSiteData } from "./defaults";
import type { SiteData } from "./types";

export async function getSiteData(): Promise<SiteData> {
  return defaultSiteData;
}
