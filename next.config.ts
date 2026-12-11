import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["firebase-admin"],
  turbopack: {
    root: path.resolve(__dirname),
  },
  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" },
    ];

    const noIndexRoutes = [
      "/admin/:path*",
      "/api/:path*",
      "/dashboard/:path*",
      "/auth/:path*",
      "/checkout/:path*",
      "/success/:path*",
      "/reset-password/:path*",
      "/cloud/:path*",
      "/creator/:path*",
    ];

    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      ...noIndexRoutes.map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
      })),
    ];
  },
};

export default nextConfig;
