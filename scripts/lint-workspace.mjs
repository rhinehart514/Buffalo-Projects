import { readdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

const sourcePaths = [
  "apps/cli/src",
  "apps/mcp/src",
  ...readdirSync(new URL("../packages/", import.meta.url))
    .map((name) => `packages/${name}/src`)
    .filter((path) => existsSync(path)),
  "scripts",
  "tools/oxlint",
];

const lint = spawnSync(
  "pnpm",
  ["exec", "oxlint", "--config", ".oxlintrc.tools.json", ...sourcePaths],
  { stdio: "inherit" },
);

if (lint.status !== 0) {
  process.exit(lint.status ?? 1);
}

const architecture = spawnSync(
  "node",
  ["scripts/check-architecture-boundaries.mjs"],
  { stdio: "inherit" },
);

if (architecture.status !== 0) {
  process.exit(architecture.status ?? 1);
}

const growth = spawnSync("node", ["scripts/check-anti-slop-growth.mjs"], {
  stdio: "inherit",
});

if (growth.status !== 0) {
  process.exit(growth.status ?? 1);
}

// Runs in the push profile too: source drift and baseline growth are both checked.
const uiDrift = spawnSync(
  "node",
  ["apps/web/scripts/audit-ui-drift.mjs", "--check"],
  {
    stdio: "inherit",
  },
);

if (uiDrift.status !== 0) {
  process.exit(uiDrift.status ?? 1);
}
