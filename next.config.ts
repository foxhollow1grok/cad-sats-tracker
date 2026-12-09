import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Classic route-segment caching (export const revalidate) keeps this small site simple.
  cacheComponents: false,
  poweredByHeader: false,
};

export default nextConfig;
