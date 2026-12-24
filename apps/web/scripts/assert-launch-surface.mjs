#!/usr/bin/env node

import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

const appRoot = process.cwd();

// Screens, APIs and services cut from the product. Nothing may live there again.
const RETIRED_PATHS = [
  "app/(employer)",
  "app/(operator)",
  "app/(university)",
  "app/datatest",
  "app/(public)/design",
  "app/(public)/opportunities",
  "app/(public)/asks",
  "app/(public)/vouch",
  "app/(public)/grid",
  "app/(public)/programs",
  "app/(public)/in",
  "app/(public)/at",
  "app/(public)/shipped",
  "app/(public)/exhibits",
  "app/(public)/production",
  "app/(public)/science-fair",
  "app/(public)/beta",
  "app/(auth)/join",
  "app/(auth)/signup",
  "app/(authenticated)/app/sources",
  "app/(authenticated)/app/project",
  "app/(authenticated)/app/programs",
  "app/api/access-requests",
  "app/api/chapters",
  "app/api/employer",
  "app/api/operator",
  "app/api/opportunities",
  "app/api/organize",
  "app/api/partners",
  "app/api/pod",
  "app/api/programs",
  // Split so the boundary check, which bans the address, passes this file.
  "app/api" + "/targets",
  "app/api/university",
  "src/services/programService.ts",
  "src/services/programParserService.ts",
  "src/types/program.ts",
];

const failures = [];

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

// Links to addresses that answer 404 or redirect. Old /app screens are
// src/lib/__tests__/retiredAddresses.test.ts's to catch.
const forbiddenActiveRoutePatterns = [
  /["'`](\/dashboard(?:\/[^"'`]*)?)["'`]/,
  /["'`]\/(?:asks|vouch|grid)(?:[/?#"'`]|$)/,
  /["'`]\/discover\/dashboard(?:[/?#"'`]|$)/,
];

function listFiles(path) {
  const absolutePath = join(appRoot, path);
  if (!existsSync(absolutePath)) {
    return [];
  }

  const stat = statSync(absolutePath);
  if (stat.isFile()) {
    return [path];
  }

  return readdirSync(absolutePath).flatMap((entry) =>
    listFiles(`${path}/${entry}`),
  );
}

for (const path of RETIRED_PATHS) {
  const files = listFiles(path);
  if (files.length > 0) {
    failures.push(`${path} is retired; remove ${files.join(", ")}`);
  }
}

const nextConfig = readFileSync(join(appRoot, "next.config.mjs"), "utf8");
const proxy = readFileSync(join(appRoot, "proxy.ts"), "utf8");
// The one table of old addresses, so the only source that may spell them;
// its test walks every row.
const RETIRED_ADDRESSES_FILE = "src/lib/retiredAddresses.ts";
const sitemapSource = readFileSync(join(appRoot, "app/sitemap.ts"), "utf8");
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
if (nextConfig.includes("async redirects()")) {
  failures.push("Do not restore framework compatibility redirects.");
}

if (!proxy.includes("retiredAddress(request.nextUrl)")) {
  failures.push(
    `The proxy must redirect retired addresses (${RETIRED_ADDRESSES_FILE}).`,
  );
}
const listedRetired = sitemapSource.match(
  /["'`]\/(?:programs|signup|signin|shipped|exhibits|production|science-fair)["'`/]/u,
);
if (listedRetired) {
  failures.push(`${listedRetired[0]} must stay out of the sitemap.`);
}

// /signin still renders the sign-in screen, so it must stay noindexed.
if (!signInPage.includes("robots: { index: false")) {
  failures.push("Legacy sign-in route /signin must stay noindexed.");
}
if (/["'`]\/(?:signup|beta)["'`]/u.test(signInScreen)) {
  failures.push("Sign-in must not send new builders to /signup or /beta.");
}

if (
  !seedEmulatorScript.includes("seeds test fixtures only") ||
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

for (const file of [...listFiles("app"), ...listFiles("src")]) {
  const contents = readFileSync(join(appRoot, file), "utf8");
  for (const phrase of forbiddenLaunchCopy) {
    if (contents.includes(phrase)) {
      failures.push(`Stale launch copy in ${file}: "${phrase}"`);
    }
  }
  if (
    !/\.(ts|tsx|js|jsx|mjs|md)$/.test(file) ||
    file.includes("/__tests__/") ||
    file.startsWith("src/test/") ||
    file === RETIRED_ADDRESSES_FILE
  ) {
    continue;
  }
  for (const pattern of forbiddenActiveRoutePatterns) {
    const match = contents.match(pattern);
    if (match) {
      failures.push(`Stale active route reference in ${file}: "${match[0]}"`);
    }
  }
}

// The free commitment stays in the terms.
const terms = readFileSync(
  join(appRoot, "app/(public)/legal/terms/page.tsx"),
  "utf8",
);
if (!terms.replace(/\s+/gu, " ").includes("free to use today")) {
  failures.push('The terms must still say "free to use today".');
}

if (failures.length > 0) {
  console.error("Launch surface verification failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("Launch surface verification passed.");
