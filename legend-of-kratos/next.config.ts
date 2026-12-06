import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  reactStrictMode: true,
  images: { unoptimized: true },
  // This app lives in a subfolder of a repository with its own lockfile.
  turbopack: { root: path.join(__dirname) },
  // Never leak the dev indicator into screenshots or the static build.
  devIndicators: false,
  // Do not write agent instruction files into the project.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // One bilingual 404 for unmatched URLs (the app has a [locale] root layout, no app/layout).
    globalNotFound: true,
  },
};

export default nextConfig;
