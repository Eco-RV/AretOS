import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Lo del hackathon vive en /labs; los enlaces viejos (demo, README, pitch, Cavos) siguen funcionando.
  async redirects() {
    return [
      { source: "/feed", destination: "/", permanent: false },
      { source: "/retos", destination: "/labs/retos", permanent: false },
      { source: "/tarjeta", destination: "/labs/tarjeta", permanent: false },
      { source: "/tarjeta/:path*", destination: "/labs/tarjeta/:path*", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
