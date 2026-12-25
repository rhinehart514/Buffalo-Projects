#!/usr/bin/env node
// Picks how much CI a change needs, from the files it touches.
//   docs:  only prose changed. Nothing to build or test.
//   small: app code only. Fast checks plus the tests that import what changed.
//   full:  anything that can break the build, deploy, data or contracts.
// Also says whether the change has any file changed-file coverage measures, so
// CI skips that job when there is nothing to measure.
// A wrong "small" is caught by the nightly full run and by App Hosting's own
// build, which keeps the previous rollout live when a build fails.

import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { isCoverageCandidate } from "./check-changed-coverage.mjs";

/** Past this many files a change is big enough to deserve everything. */
export const SMALL_LIMIT = 30;

const DOCS = [/^docs\//u, /\.md$/u, /^\.product\//u, /^LICENSE/u];

// Anything here can break the build, a contract, data or the deploy itself.
// ci-tier.test.mjs fails when an entry matches no file, so moving code out of
// one of these paths can't quietly drop its full run.
export const RISKY = [
  /(^|\/)package\.json$/u,
  /^pnpm-(lock|workspace)\.yaml$/u,
  /^\.nvmrc$/u,
  /^\.github\//u,
  /^apphosting\.yaml$/u,
  /^firebase\.json$/u,
  /\.rules$/u,
  /^firestore\.indexes\.json$/u,
  /(^|\/)tsconfig[^/]*\.json$/u,
  /(^|\/)next\.config\.[^/]+$/u,
  /(^|\/)vitest\.[^/]*config\.[^/]+$/u,
  /(^|\/)eslint\.config\.[^/]+$/u,
  /(^|\/)playwright\.config\.[^/]+$/u,
  /(^|\/)postcss\.config\.[^/]+$/u,
  /^apps\/web\/proxy\.ts$/u,
  /^apps\/web\/app\/layout\.tsx$/u,
  /^packages\//u,
  /^apps\/mcp\//u,
  /^apps\/cli\//u,
  // The two MCP endpoints and the server behind both.
  /^apps\/web\/app\/mcp\//u,
  /^apps\/web\/app\/api\/agent\/mcp\//u,
  /^apps\/web\/src\/adapters\/mcp\//u,
  // The headers and framing exception next.config.mjs and proxy.ts read.
  /^apps\/web\/src\/composition\/securityHeaders\.json$/u,
  /^apps\/web\/src\/lib\/http\/gzippedPaths\.json$/u,
  /^scripts\/check[^/]*$/u,
  /^scripts\/verify[^/]*$/u,
  /^scripts\/ci-tier[^/]*$/u,
  /^scripts\/pre-push[^/]*$/u,
  /^scripts\/refresh[^/]*$/u,
  /^apps\/web\/scripts\//u,
  /^apps\/web\/src\/data\//u,
  /^apps\/web\/src\/jobs\/employerOptOuts\.ts$/u,
];

// A page or route added or removed changes what the build has to produce.
const ROUTE_FILE =
  /^apps\/web\/app\/(.*\/)?(page|route|layout|template|default|not-found|error|global-error|loading|sitemap|robots|manifest|icon|apple-icon|opengraph-image|twitter-image)\.(tsx?|jsx?|mjs)$/u;

/**
 * @param {readonly {status: string, path: string}[]} changes
 *   `git diff --name-status` rows: A, M, D or R (renames carry the new path).
 */
export function ciTier(changes) {
  if (changes.length === 0) return "docs";
  if (changes.every(({ path }) => DOCS.some((re) => re.test(path)))) {
    return "docs";
  }
  if (changes.length > SMALL_LIMIT) return "full";
  for (const { status, path } of changes) {
    if (RISKY.some((re) => re.test(path))) return "full";
    if (status !== "M" && ROUTE_FILE.test(path)) return "full";
  }
  return "small";
}

/** Whether any added or edited file has a coverage floor to clear. */
export function needsCoverage(changes) {
  return changes.some(
    ({ status, path }) => status !== "D" && isCoverageCandidate(path),
  );
}

export function parseNameStatus(text) {
  return text
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      const [status = "", ...paths] = line.split("\t");
      // A rename reads as a delete and an add: both paths count.
      return status.startsWith("R") || status.startsWith("C")
        ? paths.map((path, i) => ({ status: i === 0 ? "D" : "A", path }))
        : [{ status: status[0] ?? "M", path: paths[0] ?? "" }];
    });
}

function main() {
  const [base, head = "HEAD"] = process.argv.slice(2);
  const forced = process.env.CI_TIER;
  let tier;
  let coverage = true;
  if (forced === "full" || !base) {
    tier = "full";
  } else {
    const diff = spawnSync(
      "git",
      ["diff", "--name-status", "--find-renames", `${base}...${head}`],
      { encoding: "utf8" },
    );
    const changes = diff.status === 0 ? parseNameStatus(diff.stdout) : null;
    tier = changes ? ciTier(changes) : "full";
    coverage = changes ? needsCoverage(changes) : true;
  }
  process.stdout.write(`${tier}\n`);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `tier=${tier}\ncoverage=${coverage}\n`,
    );
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main();
}
