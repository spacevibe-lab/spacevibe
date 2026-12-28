import type { NextConfig } from "next";

/** Static site: `next build` writes `out/`, which any static host can serve. No server and no data fetching. */
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  // The repo can sit under a home folder that has a stray pnpm-workspace.yaml; pin the root here.
  turbopack: { root: process.cwd() },
};

export default nextConfig;
