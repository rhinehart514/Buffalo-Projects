import { spawnSync } from "node:child_process";

const sourcePaths = [
  "apps/cli/src",
  "apps/mcp/src",
  "packages/core/src",
  "packages/density/src",
  "packages/projectmd/src",
  "packages/scanner/src",
  "packages/schema/src",
  "packages/ui/src",
  "scripts",
];

const lint = spawnSync(
  "pnpm",
  ["exec", "oxlint", "--config", ".oxlintrc.tools.json", ...sourcePaths],
  { stdio: "inherit" },
);

if (lint.status !== 0) {
  process.exit(lint.status ?? 1);
}

const shellScripts = ["scripts/sync-public-tools.sh"];
for (const script of shellScripts) {
  const check = spawnSync("bash", ["-n", script], { stdio: "inherit" });
  if (check.status !== 0) {
    process.exit(check.status ?? 1);
  }
}
