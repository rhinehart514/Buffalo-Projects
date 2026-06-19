import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

/**
 * Content Security Policy
 *
 * Production-hardened CSP that removes unsafe-eval where possible.
 * 'unsafe-inline' is required for styled-jsx and inline styles in Next.js.
 *
 * In production, consider using nonce-based CSP for even tighter security.
 * See: https://nextjs.org/docs/app/building-your-application/configuring/content-security-policy
 */
const isDev = process.env.NODE_ENV === "development";
const useFirebaseEmulator =
  process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === "1" ||
  process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === "true";
const emulatorConnectSrc = useFirebaseEmulator
  ? " http://localhost:* http://127.0.0.1:* ws://localhost:* ws://127.0.0.1:*"
  : "";
const upgradeInsecureRequests =
  isDev || useFirebaseEmulator ? "" : "upgrade-insecure-requests;";

const CONTENT_SECURITY_POLICY = `
  default-src 'self';
  script-src 'self' ${isDev ? "'unsafe-eval'" : ""} 'unsafe-inline' https://www.gstatic.com https://www.google-analytics.com https://www.googletagmanager.com https://app.posthog.com https://*.firebaseapp.com;
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  img-src 'self' data: blob: https://lh3.googleusercontent.com https://firebasestorage.googleapis.com https://images.unsplash.com https://*.githubusercontent.com https://www.google.com https://*.licdn.com;
  font-src 'self' data: https://fonts.gstatic.com;
  connect-src 'self'${emulatorConnectSrc} https://firebase.googleapis.com https://firebaseinstallations.googleapis.com https://firestore.googleapis.com https://firebasestorage.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://app.posthog.com https://api.resend.com https://*.upstash.io https://www.google.com https://www.google-analytics.com https://www.googletagmanager.com https://api.github.com https://generativelanguage.googleapis.com;
  frame-src 'self' https://www.youtube.com https://player.vimeo.com;
  media-src 'self' blob:;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
  ${upgradeInsecureRequests}
`
  .replace(/\s{2,}/g, " ")
  .trim();

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: CONTENT_SECURITY_POLICY,
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value:
      // Keep to widely supported features to avoid console warnings
      "accelerometer=(), autoplay=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), microphone=(), midi=(), payment=()",
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // framer-motion 12.x re-exports from motion-dom/motion-utils bare specifiers;
  // webpack can't resolve them without transpilation.
  transpilePackages: ["framer-motion", "motion-dom", "motion-utils"],
  eslint: {
    // ESLint is run separately in CI; skip during Vercel build to unblock deploys.
    ignoreDuringBuilds: true,
  },
  // Note: Turbopack is the default in Next.js 16, but production builds use Webpack
  output: "standalone",
  // Use cacheMaxMemorySize instead of deprecated isrMemoryCacheSize (removed in Next.js 14.1+)
  cacheMaxMemorySize: 0,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "firebasestorage.googleapis.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        // LinkedIn profile photos (media.licdn.com). Hotlink-safe — LinkedIn
        // serves these to any origin; they were only failing because the CSP
        // img-src above didn't allow the host.
        protocol: "https",
        hostname: "*.licdn.com",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/employer",
        destination: "/discover",
        permanent: false,
      },
      {
        source: "/university",
        destination: "/discover",
        permanent: false,
      },
      {
        source: "/curriculum",
        destination: "/",
        permanent: false,
      },
      {
        source: "/program",
        destination: "/",
        permanent: false,
      },
      {
        source: "/builders",
        destination: "/example",
        permanent: false,
      },
      {
        source: "/mentor",
        destination: "/how-it-works",
        permanent: false,
      },
      {
        source: "/mentors",
        destination: "/how-it-works",
        permanent: false,
      },
      {
        source: "/opportunities",
        destination: "/discover",
        permanent: false,
      },
      {
        source: "/opportunities/:path*",
        destination: "/discover",
        permanent: false,
      },
      {
        source: "/cohorts",
        destination: "/discover",
        permanent: false,
      },
      {
        source: "/cohorts/:path*",
        destination: "/discover",
        permanent: false,
      },
      {
        source: "/programs/:id",
        destination: "/programs",
        permanent: false,
      },
      {
        source: "/operator",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/operator/:path*",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/dashboard",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/discover/dashboard",
        destination: "/discover/workspace",
        permanent: false,
      },
      {
        source: "/discover/dashboard/settings",
        destination: "/discover/workspace/settings",
        permanent: false,
      },
      {
        source: "/dashboard/log",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/dashboard/coach",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/dashboard/profile",
        destination: "/app/settings",
        permanent: false,
      },
      {
        source: "/dashboard/settings",
        destination: "/app/settings",
        permanent: false,
      },
      {
        source: "/dashboard/integrations",
        destination: "/app/settings",
        permanent: false,
      },
      {
        source: "/dashboard/evidence",
        destination: "/app/settings",
        permanent: false,
      },
      {
        source: "/dashboard/opportunities",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/dashboard/analytics",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/dashboard/cohort",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/dashboard/projects",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/dashboard/projects/new",
        destination: "/app/projects/new",
        permanent: false,
      },
      {
        source: "/dashboard/projects/:path*",
        destination: "/app/:path*",
        permanent: false,
      },
      {
        source: "/dashboard/:path*",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/app/log",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/app/profile",
        destination: "/app/settings",
        permanent: false,
      },
      {
        source: "/app/project",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/app/projects",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/app/sources",
        destination: "/app/settings",
        permanent: false,
      },
      {
        source: "/app/use",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/app/signals",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/app/integrations",
        destination: "/app/settings",
        permanent: false,
      },
      {
        source: "/app/opportunities",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/app/analytics",
        destination: "/app",
        permanent: false,
      },
      {
        source: "/app/cohort",
        destination: "/app",
        permanent: false,
      },
      // `/home` used to render a compressed landing variant with a duplicate
      // canonical URL. There is one landing surface now: `/`.
      {
        source: "/home",
        destination: "/",
        permanent: false,
      },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
