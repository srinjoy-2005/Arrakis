import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.ARRAKIS_NEXT_DIST_DIR ?? ".next",
  reactStrictMode: true,
  transpilePackages: ["@arrakis/contracts"],
  images: { unoptimized: true },
};

export default nextConfig;
