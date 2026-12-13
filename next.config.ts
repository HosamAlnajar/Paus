import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// Static security headers. The Content-Security-Policy (with a per-request
// nonce) is set in src/proxy.ts.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  // Ignored by browsers over plain HTTP (LAN demo); effective once served over HTTPS.
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

// Hosts from APP_ORIGINS (e.g. a Cloudflare Tunnel URL) that may call Server Actions.
const appHosts = (process.env.APP_ORIGINS ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean)
  .flatMap((o) => {
    try {
      return [new URL(o).host];
    } catch {
      return [];
    }
  });

const nextConfig: NextConfig = {
  experimental: {
    serverActions: { allowedOrigins: appHosts },
  },
  poweredByHeader: false,
  serverExternalPackages: ["better-sqlite3"],
  // Allow the dev server to be used from phone/tablet on the LAN.
  allowedDevOrigins: (process.env.APP_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean)
    .map((o) => {
      try {
        return new URL(o).hostname;
      } catch {
        return o;
      }
    }),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);
