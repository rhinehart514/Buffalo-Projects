import bundleAnalyzer from "@next/bundle-analyzer";
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

// MapLibre 6's worker imports a sibling module. Next's asset bundling does
// not preserve that relationship, so serve both installed files together.
const require = createRequire(import.meta.url);
const mapWorkerDirectory = new URL(
  "./public/vendor/maplibre/",
  import.meta.url,
);
mkdirSync(mapWorkerDirectory, { recursive: true });
for (const file of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) {
  copyFileSync(
    require.resolve(`maplibre-gl/dist/${file}`),
    new URL(file, mapWorkerDirectory),
  );
}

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
  style-src 'self' 'unsafe-inline' https://api.fontshare.com;
  img-src 'self' data: blob: https://lh3.googleusercontent.com https://firebasestorage.googleapis.com https://images.unsplash.com https://*.githubusercontent.com https://www.google.com https://*.licdn.com https://*.google-analytics.com https://www.googletagmanager.com;
  font-src 'self' data: https://cdn.fontshare.com;
  connect-src 'self'${emulatorConnectSrc} https://tiles.openfreemap.org https://firebase.googleapis.com https://firebaseinstallations.googleapis.com https://firestore.googleapis.com https://firebasestorage.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://app.posthog.com https://api.resend.com https://*.upstash.io https://www.google.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://api.github.com https://generativelanguage.googleapis.com;
  worker-src 'self' blob:;
  frame-src 'self' https://www.youtube.com https://player.vimeo.com;
  media-src 'self' blob:;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  ${isDev ? "" : "frame-ancestors 'none';"}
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
  ...(!isDev
    ? [
        {
          key: "X-Frame-Options",
          value: "DENY",
        },
      ]
    : []),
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
  // Let verification builds avoid colliding with a running `next dev` cache.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // framer-motion 12.x re-exports from motion-dom/motion-utils bare specifiers;
  // webpack can't resolve them without transpilation.
  transpilePackages: ["framer-motion", "motion-dom", "motion-utils"],
  webpack(config) {
    // `@/icons` is a pure re-export barrel. Marking it side-effect free lets
    // webpack link each import to the one icon it names; otherwise every
    // route, including the root error boundary, ships every icon in the app.
    config.module.rules.push({
      test: /[\\/]src[\\/]icons[\\/]index\.ts$/,
      sideEffects: false,
    });
    return config;
  },
  eslint: {
    // ESLint is run separately in CI; skip during Vercel build to unblock deploys.
    ignoreDuringBuilds: true,
  },
  // Note: Turbopack is the default in Next.js 16, but production builds use Webpack
  output: "standalone",
  // Pin tracing to this monorepo. Inferred from lockfiles, a git worktree
  // nested inside another checkout traces from the outer repository and
  // buries server.js under .next/standalone/<worktree path>.
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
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
        // Dedicated /embed/* Route Handlers emit their own exact-origin CSP.
        // All other routes retain the site's unframeable default.
        source: "/((?!embed/).*)",
        headers: securityHeaders,
      },
      {
        // buffaloprojects.vercel.app serves the same production pages as
        // buffaloprojects.com. Keep that copy out of search so Google does
        // not weigh it against the canonical host.
        source: "/:path*",
        has: [{ type: "host", value: ".*\\.vercel\\.app" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
