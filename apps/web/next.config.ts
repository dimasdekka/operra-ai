import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.OPERRA_BUILD_DIR ?? ".next",
  transpilePackages: ["@operra/contracts", "three"],
  // Avoid compiling the entire icon catalog for a handful of named imports.
  experimental: {
    optimizePackageImports: ["@phosphor-icons/react", "@phosphor-icons/react/dist/ssr"],
  },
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
