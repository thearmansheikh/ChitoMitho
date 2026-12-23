import createNextIntlPlugin from "next-intl/plugin";
import { redirectRules } from "./src/lib/siteUrl.mjs";

const withNextIntl = createNextIntlPlugin("./src/i18n.ts");

// Content-Security-Policy. `'unsafe-inline'` is needed for scripts (Next's hydration data and the
// JSON-LD blocks) and styles (React writes style attributes); everything else is locked to the site
// itself and Supabase. A nonce would remove it, but that makes every page render per request.
// Dev also needs eval and the HMR websocket; the build that ships to Vercel never takes that branch.
const dev = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co",
  "media-src 'self' https://*.supabase.co",
  "font-src 'self' data:",
  `connect-src 'self' https://*.supabase.co${dev ? " ws://localhost:* http://localhost:*" : ""}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "upgrade-insecure-requests",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Lets a second build (for example a domain rehearsal) use its own folder: NEXT_DIST_DIR=.next-rehearsal
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "**.supabase.co" }],
  },
  // Once a custom domain is set, the free *.vercel.app address and the www/non-www twin redirect to it.
  // Tiffin by Saze is now Saze Restro: its old page and old photo addresses keep working.
  async redirects() {
    return [
      ...redirectRules(),
      { source: "/p/tiffin-by-saze", destination: "/p/saze-restro", permanent: true },
      { source: "/images/menu/tiffin-by-saze/:path*", destination: "/images/menu/saze-restro/:path*", permanent: true },
    ];
  },
  // Small, safe set of security headers.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
