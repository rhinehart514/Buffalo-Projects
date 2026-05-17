#!/usr/bin/env node

import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

const appRoot = process.cwd();
const repoRoot = join(appRoot, "../..");

const forbiddenRouteRoots = [
  "app/(employer)",
  "app/(university)",
  "app/api/access-requests",
  "app/api/employer",
  "app/api/university",
];

const requiredRedirects = [
  {
    source: "/employer",
    destination: "/opportunities",
  },
  {
    source: "/university",
    destination: "/cohorts",
  },
  {
    source: "/dashboard",
    destination: "/app",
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
    destination: "/app/sources",
  },
  {
    source: "/dashboard/opportunities",
    destination: "/app/use",
  },
  {
    source: "/dashboard/analytics",
    destination: "/app/signals",
  },
];

const failures = [];

const launchCopyFiles = [
  "app",
  "src",
  "README.md",
  "docs/product/PRD.md",
  "docs/product/LAUNCH_READINESS.md",
];
const repoRootCopyFiles = new Set([
  "README.md",
  "docs/product/PRD.md",
  "docs/product/LAUNCH_READINESS.md",
]);

const forbiddenLaunchCopy = [
  "Proof cockpit",
  "Create proof page",
  "Your work is the resume",
  "Everything else is theater",
  "Your projects, your vouches",
  "open-source accelerator for student entrepreneurs",
  "student entrepreneur accelerator",
  "operators are watching",
  "reviewer network is waiting",
  "Photo change coming soon",
  "pdf coming soon",
];

const forbiddenActiveRoutePatterns = [
  /["'`](\/dashboard(?:\/[^"'`]*)?)["'`]/,
  /["'`]\/app\/log(?:[/?#"'`]|$)/,
  /["'`]\/app\/profile(?:[/?#"'`]|$)/,
  /["'`]\/app\/project(?:[/?#"'`]|$)/,
  /["'`]\/app\/integrations(?:[/?#"'`]|$)/,
  /["'`]\/app\/opportunities(?:[/?#"'`]|$)/,
  /["'`]\/app\/analytics(?:[/?#"'`]|$)/,
  /["'`]\/app\/cohort(?:[/?#"'`]|$)/,
];

const requiredLaunchCopy = [
  {
    file: "README.md",
    phrase: "open-source project accelerator",
  },
  {
    file: "docs/product/PRODUCT_DIRECTION.md",
    phrase: "open-source project accelerator",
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

for (const { source, destination } of requiredRedirects) {
  const sourcePattern = new RegExp(`source:\\s*["']${source}["']`);
  const destinationPattern = new RegExp(
    `destination:\\s*["']${destination}["']`,
  );

  if (!sourcePattern.test(nextConfig) || !destinationPattern.test(nextConfig)) {
    failures.push(`Missing legacy redirect: ${source} -> ${destination}`);
  }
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

for (const { file, phrase } of requiredLaunchCopy) {
  const contents = readFileSync(join(repoRoot, file), "utf8");
  if (!contents.includes(phrase)) {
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
