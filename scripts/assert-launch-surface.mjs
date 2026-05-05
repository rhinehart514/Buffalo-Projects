#!/usr/bin/env node

import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

const root = process.cwd();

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
];

const failures = [];

function listFiles(path) {
  const absolutePath = join(root, path);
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

for (const path of forbiddenRouteRoots) {
  const files = listFiles(path);
  if (files.length > 0) {
    failures.push(
      `Forbidden launch placeholder files still exist under ${path}: ${files.join(", ")}`,
    );
  }
}

const nextConfig = readFileSync(join(root, "next.config.mjs"), "utf8");

for (const { source, destination } of requiredRedirects) {
  const sourcePattern = new RegExp(`source:\\s*["']${source}["']`);
  const destinationPattern = new RegExp(
    `destination:\\s*["']${destination}["']`,
  );

  if (!sourcePattern.test(nextConfig) || !destinationPattern.test(nextConfig)) {
    failures.push(`Missing legacy redirect: ${source} -> ${destination}`);
  }
}

if (failures.length > 0) {
  console.error("Launch surface verification failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("Launch surface verification passed.");
