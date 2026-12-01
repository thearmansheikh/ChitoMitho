import createNextIntlPlugin from "next-intl/plugin";
import { redirectRules } from "./src/lib/siteUrl.mjs";

const withNextIntl = createNextIntlPlugin("./src/i18n.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Lets a second build (for example a domain rehearsal) use its own folder: NEXT_DIST_DIR=.next-rehearsal
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "**.supabase.co" }],
  },
  // Once a custom domain is set, the free *.vercel.app address and the www/non-www twin redirect to it.
  async redirects() {
    return redirectRules();
  },
  // Small, safe set of security headers. No CSP: it needs the inline styles and scripts the framework
  // emits, so that deserves its own careful pass rather than a guess.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
