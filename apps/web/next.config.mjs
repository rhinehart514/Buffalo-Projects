import bundleAnalyzer from "@next/bundle-analyzer";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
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

/**
 * Next stores a route handler's Content-Type as a one-item array, and its own
 * gzip step only reads strings, so no handler is compressed. Sending the same
 * type from here first keeps it a string. Only big public answers are listed:
 * signed-in JSON, sign-in, webhooks and MCP stay as they are, since a
 * compressed answer that mixes a secret with a caller's text can leak it by
 * size. ?topic= and ?holiday= can answer a plain-text 404, so those are out.
 */
const GZIPPED_PATHS = JSON.parse(
  readFileSync(
    new URL("./src/lib/http/gzippedPaths.json", import.meta.url),
    "utf8",
  ),
);

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

/**
 * Content Security Policy
 *
 * script-src keeps 'unsafe-inline' on purpose. Every App Router page streams
 * its RSC payload through inline `self.__next_f.push(...)` scripts whose
 * contents differ per page, so they cannot be hashed. Nonces would cover
 * them, but Next only injects a nonce while rendering a request, which turns
 * every static and ISR page (jobs, events, guides, sitemap) into a dynamic
 * render. Adding a hash or nonce next to 'unsafe-inline' would make browsers
 * ignore 'unsafe-inline' and block those payload scripts.
 *
 * What the policy enforces instead:
 * - script-src-attr 'none': inline event handlers (onerror=, onclick=), the
 *   usual HTML-injection payload, never run. React never emits them.
 * - script-src lists only origins the browser loads code from: gtag.js
 *   (googletagmanager).
 * - connect-src lists only origins the browser calls. Resend, Gemini, and
 *   GitHub are reached from the server only.
 * - frame-src 'self': the only iframe is the 469 Franklin model.
 *
 * JSON-LD blocks (type="application/ld+json") are data, not script, and are
 * unaffected by script-src.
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
  script-src 'self' ${isDev ? "'unsafe-eval'" : ""} 'unsafe-inline' https://www.googletagmanager.com;
  script-src-attr 'none';
  style-src 'self' 'unsafe-inline' https://api.fontshare.com;
  img-src 'self' data: blob: https://lh3.googleusercontent.com https://firebasestorage.googleapis.com https://images.unsplash.com https://*.githubusercontent.com https://www.google.com https://*.licdn.com https://*.google-analytics.com https://www.googletagmanager.com;
  font-src 'self' data: https://cdn.fontshare.com;
  connect-src 'self'${emulatorConnectSrc} https://tiles.openfreemap.org https://firebase.googleapis.com https://firebaseinstallations.googleapis.com https://firestore.googleapis.com https://firebasestorage.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.google.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com;
  worker-src 'self' blob:;
  frame-src 'self';
  media-src 'self' blob:;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  ${isDev ? "" : "frame-ancestors 'none';"}
  ${upgradeInsecureRequests}
`
  .replace(/\s{2,}/g, " ")
  .trim();

// Shared with proxy.ts. Permissions-Policy keeps to widely supported features,
// so browsers log no warnings.
const SECURITY = JSON.parse(
  readFileSync(
    new URL("./src/composition/securityHeaders.json", import.meta.url),
    "utf8",
  ),
);

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: CONTENT_SECURITY_POLICY,
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  ...Object.entries(SECURITY.headers).map(([key, value]) => ({ key, value })),
];

// The commit this build serves, for /api/health and the deploy-lag alarm:
// .build-sha when the refresh wrote one before uploading source, else the
// build's own git checkout, else unknown.
function buildSha() {
  const file = new URL("../../.build-sha", import.meta.url);
  if (existsSync(file)) return readFileSync(file, "utf8").trim();
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}
const BUILD_SHA = buildSha();

const PLATFORM_HOSTS = "(.*\\.hosted\\.app|.*\\.run\\.app)";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: { BUILD_SHA },
  // App Hosting (apphosting.yaml) deploys a commit after CI typechecked it, so
  // the deploy build skips the minute-long repeat. CI's build skips it too: its
  // deep checks job runs the same typecheck beside the build (ci.yml). Every
  // other build still typechecks.
  typescript: {
    ignoreBuildErrors: process.env.SKIP_BUILD_TYPECHECK === "1",
  },
  experimental: {
    webpackMemoryOptimizations: true,
    // CI's gate build (scripts/verify.mjs) traces the server's files while the
    // pages render, which saves 10 to 20 seconds and needs webpack in workers.
    // The deploy build doesn't: its 8 GB builder hasn't been measured with it.
    ...(process.env.TRACE_BESIDE_BUILD === "1" && {
      webpackBuildWorker: true,
      parallelServerBuildTraces: true,
    }),
    // Pages rendered on demand (job, event, organization pages) were written
    // to the instance's disk, which on Cloud Run is RAM, with no limit: an
    // instance that served ~900 job pages ran out of its 2 GiB and was killed.
    // The CDN holds rendered pages; the instance keeps only the bounded
    // memory cache below. Build-time prerenders are still read from disk.
    isrFlushToDisk: false,
  },
  // Let verification builds avoid colliding with a running `next dev` cache.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // framer-motion 12.x re-exports from motion-dom/motion-utils bare specifiers;
  // webpack can't resolve them without transpilation.
  transpilePackages: ["framer-motion", "motion-dom", "motion-utils"],
  webpack(config, { dev }) {
    // Production builds never reuse webpack's disk cache (App Hosting starts
    // clean and the build command deletes .next/cache), so writing it only
    // cost time: on App Hosting's 2-vCPU builder the compile drops from 4.1
    // to 2.5 minutes with an in-memory cache.
    if (config.cache && !dev) {
      config.cache = Object.freeze({ type: "memory" });
    }
    // `@/icons` is a pure re-export barrel. Marking it side-effect free lets
    // webpack link each import to the one icon it names; otherwise every
    // route, including the root error boundary, ships every icon in the app.
    config.module.rules.push({
      test: /[\\/]src[\\/]icons[\\/]index\.ts$/,
      sideEffects: false,
    });
    // apps/mcp and the packages it reads write Node ESM imports ("./x.js")
    // for files that are really ./x.ts. Only their own imports get the alias,
    // so nothing else in the build resolves differently.
    config.module.rules.push({
      test: /[\\/](?:apps[\\/]mcp|packages[\\/][^\\/]+)[\\/]src[\\/].+\.ts$/,
      resolve: { extensionAlias: { ".js": [".ts", ".js"] } },
    });
    return config;
  },
  // Turbopack is the default in Next.js 16. This app builds and serves with
  // webpack (`--webpack` in package.json) because of the webpack() hook above.
  output: "standalone",
  // Pin tracing to this monorepo. Inferred from lockfiles, a git worktree
  // nested inside another checkout traces from the outer repository and
  // buries server.js under .next/standalone/<worktree path>.
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  // src/data/bundledSnapshots.ts reads these at runtime instead of importing
  // them, so the tracer cannot see them on its own.
  outputFileTracingIncludes: {
    "/**": ["./src/data/*.json"],
  },
  // A bounded per-instance LRU of rendered pages, so a page asked for twice
  // between CDN misses renders once. With isrFlushToDisk off this is the
  // instance's whole page cache: it can't grow past this. 64 MB held about
  // 250 of some 4,000 job pages, so most CDN misses rendered again; instances
  // peak near 57% of their 2 GiB (12/17), which leaves room for 256 MB.
  cacheMaxMemorySize: 256 * 1024 * 1024,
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
        source: `/((?!${SECURITY.ownFramingPrefix.slice(1)}).*)`,
        headers: securityHeaders,
      },
      {
        // Files in public/ otherwise ship with max-age=0, so the CDN asked the
        // server again on every view: the favicon alone was the busiest route
        // on Cloud Run. A rollout purges the CDN, so a day at the edge only
        // delays a same-name file replaced between deploys.
        source: "/:path*.:ext(svg|png|ico|webp|jpe?g|gif|avif|woff2?)",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        // MapLibre's worker files (copied in at build, above) and robots.txt
        // shipped with max-age=0, so every map view asked Cloud Run for the
        // 144 KB library again. Same rule as the images: a rollout purges
        // the CDN.
        source: "/vendor/:path*",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/robots.txt",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, s-maxage=86400",
          },
        ],
      },
      {
        // Next fixes app/sitemap.ts at max-age=0, so every crawler visit sent
        // 1.2 MB from the server. An hour, like the sitemap's own revalidate.
        // A failed render carries this too, but the CDN never stores a 500.
        source: "/sitemap.xml",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=3600, must-revalidate",
          },
        ],
      },
      {
        source: "/assets/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      // The hosts' own domains serve the same production pages as
      // buffaloprojects.com. Keep those copies out of search so Google does
      // not weigh them against the canonical host. Match the public host
      // only: on App Hosting, Host is always the internal *.run.app address
      // and the address the visitor used is in x-forwarded-host.
      {
        source: "/:path*",
        has: [
          { type: "header", key: "x-forwarded-host", value: PLATFORM_HOSTS },
        ],
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
      ...GZIPPED_PATHS.map(({ path, type, unlessQuery = [] }) => ({
        source: path,
        missing: unlessQuery.map((key) => ({ type: "query", key })),
        headers: [{ key: "Content-Type", value: type }],
      })),
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
