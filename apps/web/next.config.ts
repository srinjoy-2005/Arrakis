import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig => ({
  // Keep builds from replacing files used by the running development server.
  distDir: process.env.ARRAKIS_NEXT_DIST_DIR ??
    (phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next"),
  reactStrictMode: true,
  transpilePackages: ["@arrakis/contracts"],
  images: { unoptimized: true },
  async headers() {
    return [{
      source: "/:path*",
      // Preview frames can navigate. Keep Arrakis out of those frames even after a redirect.
      headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" }],
    }];
  },
});

export default nextConfig;
