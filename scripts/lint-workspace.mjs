import { spawnSync } from "node:child_process";

const sourcePaths = [
  "apps/cli/src",
  "apps/mcp/src",
  "packages/core/src",
  "packages/density/src",
  "packages/projectmd/src",
  "packages/project-client/src",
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

const architectureTests = spawnSync(
  "node",
  ["--test", "scripts/check-architecture-boundaries.test.mjs"],
  { stdio: "inherit" },
);

if (architectureTests.status !== 0) {
  process.exit(architectureTests.status ?? 1);
}

const architecture = spawnSync(
  "node",
  ["scripts/check-architecture-boundaries.mjs"],
  { stdio: "inherit" },
);

if (architecture.status !== 0) {
  process.exit(architecture.status ?? 1);
}
