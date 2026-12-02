import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // PGlite loads WASM assets from disk at runtime — keep it out of the bundle.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // Allow the sandboxed preview host to talk to the dev server.
  allowedDevOrigins: ["*.e2b.app", "e2b.app", "*.arena.ai", "arena.ai"],
  images: { unoptimized: true },
};

export default nextConfig;
