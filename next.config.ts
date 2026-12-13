import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : undefined;
const supabaseHost = supabaseUrl?.hostname;

// A partial Content-Security-Policy. Images may only come from this site and the
// project's Supabase storage, so user-supplied URLs cannot reach outside servers.
// script-src is left to Next.js defaults (its inline bootstrap scripts need nonces).
const imageSources = ["'self'", "data:", "blob:", supabaseUrl?.origin ?? ""].filter(Boolean).join(" ");
const contentSecurityPolicy = [
  `img-src ${imageSources}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// Testing on a phone during development: the phone reaches the dev server over the
// local network or through an HTTPS tunnel, so the host is not localhost. Development
// builds only; production keeps Next.js's strict same-origin checks.
const phoneTestHosts = ["192.168.*.*", "10.*.*.*", "*.trycloudflare.com", "**.devtunnels.ms"];
const devOnly: NextConfig =
  process.env.NODE_ENV === "development"
    ? { allowedDevOrigins: phoneTestHosts, experimental: { serverActions: { allowedOrigins: phoneTestHosts } } }
    : {};

const nextConfig: NextConfig = {
  ...devOnly,
  // Every screen is personalised and read per request, so Cache Components is not used.
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // The service worker must never be served from a cache, or app updates would stall.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
