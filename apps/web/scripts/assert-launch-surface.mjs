#!/usr/bin/env node

import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

const appRoot = process.cwd();
const repoRoot = join(appRoot, "../..");

const forbiddenRouteRoots = [
  "app/(employer)",
  "app/(operator)",
  "app/(university)",
  "app/(public)/cohorts",
  "app/(public)/opportunities",
  "app/api/access-requests",
  "app/api/chapters",
  "app/api/cohorts",
  "app/api/employer",
  "app/api/operator",
  // `/api/opportunities` remains canonical while published CLI/MCP clients use
  // the `/api/targets` compatibility alias.
  "app/api/organize",
  "app/api/partners",
  "app/api/pod",
  "app/api/university",
];

const requiredRedirects = [
  {
    source: "/employer",
    destination: "/",
  },
  {
    source: "/university",
    destination: "/",
  },
  {
    source: "/dashboard",
    destination: "/app",
  },
  {
    source: "/discover/dashboard",
    destination: "/app",
  },
  {
    source: "/discover/dashboard/settings",
    destination: "/app/settings",
  },
  {
    source: "/dashboard/log",
    destination: "/app",
  },
  {
    source: "/dashboard/profile",
    destination: "/app/settings",
  },
  {
    source: "/dashboard/integrations",
    destination: "/app/settings",
  },
  {
    source: "/dashboard/opportunities",
    destination: "/app",
  },
  {
    source: "/dashboard/analytics",
    destination: "/app",
  },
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
  // Free-as-pitch drift — free is table stakes per STRATEGY.md; do not
  // lead user-facing copy with it. legal/terms uses lowercase "free
  // forever" intentionally and is not caught by these capitalized forms.
  "Free forever",
  "Free, forever",
  "free-forever",
  // Social-product drift — pure outbound per STRATEGY.md.
  "peer vouches",
];

const forbiddenActiveRoutePatterns = [
  /["'`](\/dashboard(?:\/[^"'`]*)?)["'`]/,
  /["'`]\/app\/log(?:[/?#"'`]|$)/,
  /["'`]\/app\/profile(?:[/?#"'`]|$)/,
  /["'`]\/app\/project(?:[/?#"'`]|$)/,
  /["'`]\/app\/integrations(?:[/?#"'`]|$)/,
  // /app/opportunities is now a REAL adaptive route (Phase 3 Route inbox),
  // revealed only once routing unlocks — no longer forbidden drift.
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
const sitemapConfig = readFileSync(
  join(appRoot, "next-sitemap.config.cjs"),
  "utf8",
);
const programsApi = readFileSync(
  join(appRoot, "app/api/programs/route.ts"),
  "utf8",
);
const programsParseApi = readFileSync(
  join(appRoot, "app/api/programs/parse/route.ts"),
  "utf8",
);
const programsDetailApi = readFileSync(
  join(appRoot, "app/api/programs/[id]/route.ts"),
  "utf8",
);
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

for (const { source, destination } of requiredRedirects) {
  const entry = `${JSON.stringify(source)}: ${JSON.stringify(destination)}`;
  if (!middleware.includes(entry)) {
    failures.push(`Missing legacy redirect: ${source} -> ${destination}`);
  }
}

if (nextConfig.includes("async redirects()")) {
  failures.push("Legacy redirects must stay consolidated in middleware.ts.");
}

if (
  !middleware.includes('pathname.startsWith("/programs/")') ||
  !middleware.includes('new URL("/programs", request.url)')
) {
  failures.push("Missing paused Programs detail compatibility redirect.");
}

for (const requiredProgramDeferral of [
  '"/programs"',
  '"/programs/*"',
  '"/design"',
  '"/design/*"',
  '"/signup"',
  '"/signin"',
]) {
  if (!sitemapConfig.includes(requiredProgramDeferral)) {
    failures.push(
      `Launch surface is missing sitemap exclusion: ${requiredProgramDeferral}`,
    );
  }
}

for (const path of deferredRoutePaths) {
  if (existsSync(join(appRoot, path))) {
    failures.push(
      `Deferred IA route must stay removed (deleted in f1081eff): ${path}`,
    );
  }
}

for (const [file, contents] of [
  ["app/api/programs/route.ts", programsApi],
  ["app/api/programs/parse/route.ts", programsParseApi],
  ["app/api/programs/[id]/route.ts", programsDetailApi],
]) {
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
  !rootLayout.includes('strategy="beforeInteractive"') ||
  !rootLayout.includes("<ServiceWorkerRegistration />")
) {
  failures.push(
    "Legacy service-worker cleanup must run globally before and after hydration.",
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
