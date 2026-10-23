#!/usr/bin/env node

import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

const appRoot = process.cwd();
const repoRoot = join(appRoot, "../..");

const forbiddenRouteRoots = [
  "app/(employer)",
  "app/(operator)",
  "app/(university)",
  "app/(public)/design",
  "app/datatest",
  "app/(public)/opportunities",
  "app/api/access-requests",
  "app/api/chapters",
  "app/api/employer",
  "app/api/operator",
  "app/api/opportunities",
  "app/api/organize",
  "app/api/partners",
  "app/api/pod",
  "app/api/programs",
  ["app", "api", "targets"].join("/"),
  "app/api/university",
];

const failures = [];

const launchCopyFiles = ["app", "src"];
const repoRootCopyFiles = new Set([]);

const forbiddenLaunchCopy = [
  "Proof cockpit",
  "Create proof page",
  "Your work is the resume",
  "Everything else is theater",
  "Your projects, your vouches",
  "open-source accelerator for student entrepreneurs",
  "student entrepreneur accelerator",
  "open-source project accelerator",
  "operators are watching",
  "reviewer network is waiting",
  "Photo change coming soon",
  "pdf coming soon",
  "coming soon",
  // Free-as-pitch drift — free is table stakes; do not
  // lead user-facing copy with it. legal/terms uses lowercase "free
  // forever" intentionally and is not caught by these capitalized forms.
  "Free forever",
  "Free, forever",
  "free-forever",
  // Social-product drift — pure outbound is not the current product.
  "peer vouches",
];

const forbiddenActiveRoutePatterns = [
  /["'`](\/dashboard(?:\/[^"'`]*)?)["'`]/,
  /["'`]\/app\/log(?:[/?#"'`]|$)/,
  /["'`]\/app\/project(?:[/?#"'`]|$)/,
  /["'`]\/app\/integrations(?:[/?#"'`]|$)/,
  /["'`]\/app\/opportunities(?:[/?#"'`]|$)/,
  /["'`]\/app\/analytics(?:[/?#"'`]|$)/,
  /["'`]\/app\/cohort(?:[/?#"'`]|$)/,
  /["'`]\/app\/sources(?:[/?#"'`]|$)/,
  /["'`]\/app\/use(?:[/?#"'`]|$)/,
  /["'`]\/app\/signals(?:[/?#"'`]|$)/,
  /["'`]\/discover\/dashboard(?:[/?#"'`]|$)/,
];

const forbiddenPublicEntrypointPatterns = [
  /["'`]\/dashboard(?:[/?#"'`]|$)/,
  /["'`]\/dashboard\/[^"'`]+["'`]/,
  /\/app\/sources/,
  /\/app\/use/,
  /\/app\/signals/,
];

const requiredLaunchCopy = [
  // The record-first hero assertion (LandingRecordStarter.tsx / "become a record
  // you can send") was removed 2026-06-19: that component no longer exists (the
  // landing was rebuilt to HomeScreen/LandingComposer) and the phrase is
  // record-first copy retired by the locked cohort-first MISSION. The
  // cohort-first landing redesign loop should add a fresh hero-positioning
  // assertion against the current landing surface.
  {
    // Wave 11 (commit 3ec8fb48) intentionally softened "free forever" →
    // "free to use today" (no paid tiers, no hidden fees). Assert the softened
    // free commitment stays in the legal terms.
    file: "apps/web/app/(public)/legal/terms/page.tsx",
    phrase: "free to use today",
  },
];

function listFiles(path, base = appRoot) {
  const absolutePath = join(base, path);
  if (!existsSync(absolutePath)) {
    return [];
  }

  const stat = statSync(absolutePath);
  if (stat.isFile()) {
    return [path];
  }

  return readdirSync(absolutePath).flatMap((entry) =>
    listFiles(`${path}/${entry}`, base),
  );
}

for (const path of forbiddenRouteRoots) {
  const files = listFiles(path);
  if (files.length > 0) {
    failures.push(
      `Forbidden launch placeholder files still exist under ${path}: ${files.join(", ")}`,
    );
  }
}

const nextConfig = readFileSync(join(appRoot, "next.config.mjs"), "utf8");
const middleware = readFileSync(join(appRoot, "middleware.ts"), "utf8");
const sitemapSource = readFileSync(join(appRoot, "app/sitemap.ts"), "utf8");
// Deferred IA routes (/programs, /programs/[id], /app/programs/new, /in/buffalo,
// /at/[school]) were deleted in commit f1081eff. They are now gone from the
// filesystem entirely, enforced by the deferredRoutePaths existsSync check
// below, so there is nothing left to readFileSync for copy assertions here.
const deferredRoutePaths = [
  "app/(public)/programs/page.tsx",
  "app/(public)/programs/[id]/page.tsx",
  "app/(authenticated)/app/programs/new/page.tsx",
  "app/(authenticated)/app/programs/new/NewProgramScreen.tsx",
  "app/(public)/in/buffalo/page.tsx",
  "app/(public)/at/[school]/page.tsx",
];
const deferredProgramBackendPaths = [
  "src/services/programService.ts",
  "src/services/programParserService.ts",
  "src/types/program.ts",
];
const joinAccountStep = readFileSync(
  join(appRoot, "app/(auth)/join/JoinAccountStep.tsx"),
  "utf8",
);
const joinTokenInvite = readFileSync(
  join(appRoot, "app/(auth)/join/JoinTokenInvite.tsx"),
  "utf8",
);
const signUpPage = readFileSync(
  join(appRoot, "app/(auth)/signup/page.tsx"),
  "utf8",
);
const signInPage = readFileSync(
  join(appRoot, "app/(auth)/signin/page.tsx"),
  "utf8",
);
const signInScreen = readFileSync(
  join(appRoot, "app/(auth)/signin/screen.tsx"),
  "utf8",
);
const seedEmulatorScript = readFileSync(
  join(appRoot, "scripts/seed-emulator.mjs"),
  "utf8",
);
const rootLayout = readFileSync(join(appRoot, "app/layout.tsx"), "utf8");
const workspaceProviders = readFileSync(
  join(appRoot, "app/providers.tsx"),
  "utf8",
);

if (
  middleware.includes("LEGACY_EXACT_REDIRECTS") ||
  middleware.includes("LEGACY_AUTH_COOKIES")
) {
  failures.push("Retired redirects and auth cookies must not be restored.");
}

if (nextConfig.includes("async redirects()")) {
  failures.push("Do not restore framework compatibility redirects.");
}

if (middleware.includes('pathname.startsWith("/programs/")')) {
  failures.push(
    "Retired Programs routes must not redirect into the current product.",
  );
}

for (const deferredSitemapRoute of [
  '"/programs"',
  '"/programs/*"',
  '"/signup"',
  '"/signin"',
]) {
  if (sitemapSource.includes(deferredSitemapRoute)) {
    failures.push(
      `Deferred route must stay out of the sitemap: ${deferredSitemapRoute}`,
    );
  }
}

// The building side is one Build area at /shipped. The old index pages are
// sections of it now and their URLs 308 there from middleware; a restored
// index page would be unreachable and split the area again.
for (const path of [
  "app/(public)/asks/page.tsx",
  "app/(public)/exhibits/page.tsx",
  "app/(public)/production/page.tsx",
  "app/(public)/science-fair/page.tsx",
]) {
  if (existsSync(join(appRoot, path))) {
    failures.push(
      `Build index pages are sections of /shipped now; remove ${path}`,
    );
  }
}
if (!middleware.includes("legacyBuildAreaRedirect(request.nextUrl)")) {
  failures.push(
    "Middleware must redirect the old Build index URLs into /shipped sections.",
  );
}
if (!sitemapSource.includes('"/shipped"')) {
  failures.push("The Build area (/shipped) belongs in the sitemap.");
}

// Build Season stays unlinked and out of the sitemap until its public
// announcement on Nov 1, 2026. Drop this check as part of that launch.
const publicNavigationSource = readFileSync(
  join(appRoot, "src/components/public/publicNavigation.ts"),
  "utf8",
);
for (const [file, contents] of [
  ["app/sitemap.ts", sitemapSource],
  ["src/components/public/publicNavigation.ts", publicNavigationSource],
]) {
  if (contents.includes("/build-season")) {
    failures.push(`Build Season must stay unlinked before Nov 1: ${file}`);
  }
}

for (const path of deferredRoutePaths) {
  if (existsSync(join(appRoot, path))) {
    failures.push(
      `Deferred IA route must stay removed (deleted in f1081eff): ${path}`,
    );
  }
}

for (const [file, contents] of []) {
  if (!contents.includes("Programs are paused.")) {
    failures.push(
      `Deferred Programs API must return a paused response in ${file}.`,
    );
  }
  if (
    /createProgram|listPrograms|parseProgramFromUrl|getProgram|deleteProgram/.test(
      contents,
    )
  ) {
    failures.push(
      `Deferred Programs API must not call active program work in ${file}.`,
    );
  }
}

for (const path of deferredProgramBackendPaths) {
  if (existsSync(join(appRoot, path))) {
    failures.push(
      `Deferred Programs backend implementation must stay removed: ${path}`,
    );
  }
}

if (joinAccountStep.includes('href="/signup"')) {
  failures.push("/join must not send account-first users to legacy signup.");
}

if (joinTokenInvite.includes('href="/signup"')) {
  failures.push(
    "Expired join-token fallback should point to /join, not /signup.",
  );
}

// /signin still renders the sign-in screen, so it must stay noindexed. /signup
// was folded into the single /join account funnel (it now redirects and renders
// no indexable HTML), so assert the redirect rather than dead head metadata.
if (!signInPage.includes("robots: { index: false")) {
  failures.push("Legacy sign-in route /signin must stay noindexed.");
}
if (!signUpPage.includes("redirect(`/join")) {
  failures.push("Legacy /signup must redirect into the /join account funnel.");
}

if (signInScreen.includes(': "/signup"')) {
  failures.push("Default sign-in account creation path must point to /join.");
}

if (
  !seedEmulatorScript.includes("test-fixture projects only") ||
  !seedEmulatorScript.includes("Refusing to seed without the Firebase emulator")
) {
  failures.push(
    "Seed script must stay explicitly limited to local test fixtures.",
  );
}

if (
  !rootLayout.includes('id="retire-legacy-service-worker"') ||
  !rootLayout.includes('strategy="beforeInteractive"')
) {
  failures.push(
    "Legacy service-worker cleanup must run globally before hydration.",
  );
}

if (workspaceProviders.includes("<ServiceWorkerRegistration />")) {
  failures.push(
    "Service-worker cleanup belongs in the root layout, not workspace-only providers.",
  );
}

for (const path of launchCopyFiles) {
  const rootForFile = repoRootCopyFiles.has(path) ? repoRoot : appRoot;
  for (const file of listFiles(path, rootForFile)) {
    const contents = readFileSync(join(rootForFile, file), "utf8");
    for (const phrase of forbiddenLaunchCopy) {
      if (contents.includes(phrase)) {
        failures.push(`Stale launch copy in ${file}: "${phrase}"`);
      }
    }
  }
}

for (const file of [...listFiles("app"), ...listFiles("src")]) {
  if (
    !/\.(ts|tsx|js|jsx|mjs|md)$/.test(file) ||
    file.includes("/__tests__/") ||
    file.startsWith("src/test/")
  ) {
    continue;
  }
  const contents = readFileSync(join(appRoot, file), "utf8");
  for (const pattern of forbiddenActiveRoutePatterns) {
    const match = contents.match(pattern);
    if (match) {
      failures.push(`Stale active route reference in ${file}: "${match[0]}"`);
    }
  }
}

// Install metadata belongs to the inherited private workspace. Scan it and the
// optional worker without treating either as a public Open Cohorts entrypoint.
for (const file of [
  "app/(authenticated)/app/workspaceManifest.ts",
  "public/service-worker.js",
]) {
  const absolute = join(appRoot, file);
  if (!existsSync(absolute)) {
    continue;
  }
  const contents = readFileSync(absolute, "utf8");
  for (const pattern of forbiddenPublicEntrypointPatterns) {
    const match = contents.match(pattern);
    if (match) {
      failures.push(`Stale public entrypoint in ${file}: "${match[0]}"`);
    }
  }
}

const collapseWhitespace = (s) => s.replace(/\s+/g, " ");

for (const { file, phrase } of requiredLaunchCopy) {
  const absolute = join(repoRoot, file);
  if (!existsSync(absolute)) {
    failures.push(`Required launch-copy file is missing: ${file}`);
    continue;
  }
  const contents = readFileSync(absolute, "utf8");
  if (!collapseWhitespace(contents).includes(collapseWhitespace(phrase))) {
    failures.push(`Missing required launch copy in ${file}: "${phrase}"`);
  }
}

const lefthookConfig = readFileSync(join(repoRoot, "lefthook.yml"), "utf8");
void lefthookConfig;

if (failures.length > 0) {
  console.error("Launch surface verification failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("Launch surface verification passed.");
