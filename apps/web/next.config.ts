import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.OPERRA_BUILD_DIR ?? ".next",
  transpilePackages: ["@operra/contracts", "three"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.OPERRA_API_URL ?? "http://127.0.0.1:8000"}/:path*`,
      },
    ];
  },
};

export default nextConfig;
