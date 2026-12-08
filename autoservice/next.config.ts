import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pg"],
  // the repository root holds another project with its own lockfile
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
