import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The repository root has its own lockfile (another app); pin tracing to this package.
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
