import type { Dictionary } from "./dictionary";

/** Absolute site URL for canonical links and the sitemap. Set NEXT_PUBLIC_SITE_URL in production. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3100").replace(/\/$/, "");

export type NavKey = keyof Dictionary["nav"];

export const navGroups: { key: keyof Dictionary["navGroups"]; items: { key: NavKey; path: string }[] }[] = [
  {
    key: "story",
    items: [
      { key: "saga", path: "/saga" },
      { key: "history", path: "/history" },
      { key: "timeline", path: "/timeline" },
      { key: "compare", path: "/compare" },
    ],
  },
  {
    key: "archive",
    items: [
      { key: "characters", path: "/characters" },
      { key: "relationships", path: "/relationships" },
      { key: "family", path: "/family" },
      { key: "battles", path: "/battles" },
    ],
  },
  {
    key: "worlds",
    items: [
      { key: "realms", path: "/realms" },
      { key: "greece", path: "/greece" },
    ],
  },
  {
    key: "museum",
    items: [
      { key: "weapons", path: "/weapons" },
      { key: "gallery", path: "/gallery" },
      { key: "secrets", path: "/secrets" },
      { key: "sources", path: "/sources" },
    ],
  },
];

/** Every static route (without locale) — used by the sitemap and the e2e tests. */
export const staticRoutes = [
  "/",
  "/saga",
  "/history",
  "/timeline",
  "/characters",
  "/relationships",
  "/family",
  "/battles",
  "/weapons",
  "/realms",
  "/greece",
  "/gallery",
  "/compare",
  "/secrets",
  "/search",
  "/sources",
];
