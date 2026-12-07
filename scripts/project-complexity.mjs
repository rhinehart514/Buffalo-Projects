// Counts the builder/project side of the codebase the same way every time, so
// the consolidation toward the project record is measured, not claimed.
//
//   node scripts/project-complexity.mjs          prints counts against baseline and target
//   node scripts/project-complexity.mjs --json   machine-readable
//   node scripts/project-complexity.mjs --enforce exits 1 if any count is above its baseline
//
// --enforce belongs in scripts/check only once the old stores are switched off;
// while both run side by side, counts are expected to rise before they fall.

import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root =
  process.env["COMPLEXITY_ROOT"] ??
  fileURLToPath(new URL("..", import.meta.url));
const web = "apps/web/src";
const PROJECT_DIRS = [
  "projects",
  "projectModel",
  "projectImport",
  "projectAsks",
  "projectEngagements",
  "exchanges",
  "building",
  "buildCycles",
  "shipped",
  "weeklyProduction",
  "exhibits",
  "vouches",
  "record",
  "connections",
  "agentSkills",
  "agentDelegation",
  "teams",
  "interest",
  "notices",
  "waitlist",
  "profile",
  "opportunityActions",
  "wants",
  "background",
  "papers",
  "calls",
  "doors",
  "next-steps",
  "presence",
  "projectRecord",
].map((dir) => join(web, dir));
const PACKAGE_DIRS = [
  "apps/cli/src",
  "apps/mcp/src",
  "packages/projectmd",
  "packages/scanner",
  "packages/project-client",
  "packages/schema/src",
];
const API_DIRS = [
  "builder",
  "buffalo",
  "project-import",
  "building",
  "exchanges",
  "teams",
  "vouch",
  "agent-connections",
  "agent-skills",
  "agent-tasks",
  "project-model",
  "project-field",
  "presence",
  "interest",
  "invites",
  "waitlist",
  "github",
  "linear",
  "webhook",
  "snapshots",
  "artifacts",
  "questions",
  "opportunity-actions",
  "projects",
  "agent-keys",
].map((dir) => join("apps/web/app/api", dir));

const isTest = (path) =>
  /(\.test\.|\.spec\.|__tests__|\/test\/|\/generated\/|\.d\.ts$)/u.test(path);

async function files(dir) {
  const out = [];
  async function walk(current) {
    let entries;
    try {
      entries = await readdir(join(root, current), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "node_modules" && entry.name !== "dist")
          await walk(path);
      } else if (/\.(ts|tsx)$/u.test(entry.name) && !isTest(path)) {
        out.push(path);
      }
    }
  }
  await walk(dir);
  return out;
}

async function measure() {
  const projectFiles = (
    await Promise.all([...PROJECT_DIRS, ...PACKAGE_DIRS].map(files))
  ).flat();
  const routeFiles = (await Promise.all(API_DIRS.map(files)))
    .flat()
    .filter((f) => /\/route\.ts$/u.test(f));
  const sources = new Map();
  for (const file of [...projectFiles, ...routeFiles])
    sources.set(file, await readFile(join(root, file), "utf8"));
  const lines = [...sources.values()].reduce(
    (sum, text) => sum + text.split("\n").length,
    0,
  );
  const collections = new Set();
  for (const text of sources.values()) {
    for (const match of text.matchAll(
      /\.collection(?:Group)?\(\s*["'`]([A-Za-z_]+)["'`]/gu,
    ))
      collections.add(match[1]);
  }
  const mcp = sources.get("apps/mcp/src/tools.ts") ?? "";
  const recordTools = sources.get("apps/mcp/src/recordTools.ts") ?? "";
  const statusEnums = [...sources.entries()]
    .filter(([file]) => !file.startsWith("apps/web/app/"))
    .reduce(
      (sum, [, text]) =>
        sum +
        (
          text.match(
            /(?:status|state|lifecycle|privacy|visibility|sharing|stage)\w*Schema\s*=\s*z\s*\.\s*enum\(/giu,
          ) ?? []
        ).length,
      0,
    );
  return {
    nonTestLines: lines,
    routeFiles: routeFiles.length,
    firestoreCollections: collections.size,
    builderMcpTools:
      (mcp.match(/defineTool\(\{/gu) ?? []).length +
      1 +
      (recordTools.match(/name: "buffalo\./gu) ?? []).length,
    statusEnums,
  };
}

const baseline = JSON.parse(
  await readFile(
    join(root, "scripts/project-complexity-baseline.json"),
    "utf8",
  ),
);
const now = await measure();
if (process.argv.includes("--json")) {
  console.log(
    JSON.stringify(
      { now, baseline: baseline.counts, target: baseline.target },
      null,
      2,
    ),
  );
} else {
  for (const [name, value] of Object.entries(now)) {
    console.log(
      `${name.padEnd(22)} ${String(value).padStart(7)}   baseline ${String(baseline.counts[name]).padStart(7)}   target ${String(baseline.target[name]).padStart(7)}`,
    );
  }
}
if (process.argv.includes("--enforce")) {
  const over = Object.entries(now).filter(
    ([name, value]) => value > baseline.counts[name],
  );
  for (const [name, value] of over)
    console.error(
      `${name} grew to ${value} (baseline ${baseline.counts[name]}). Remove what the record replaces, then lower the baseline.`,
    );
  process.exitCode = over.length ? 1 : 0;
}
