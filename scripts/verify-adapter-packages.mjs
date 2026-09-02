#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const adapters = [
  { name: "buffalo-projects", directory: "apps/cli", archive: "cli.tgz" },
  {
    name: "buffalo-projects-mcp",
    directory: "apps/mcp",
    archive: "mcp.tgz",
  },
];
const temporaryDirectory = mkdtempSync(
  path.join(tmpdir(), "buffalo-adapter-packs-"),
);

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    cwd: root,
    encoding: "utf8",
    stdio: options.capture ? "pipe" : "inherit",
  });
}

try {
  for (const adapter of adapters) {
    run("pnpm", ["--filter", adapter.name, "build"]);

    const archivePath = path.join(temporaryDirectory, adapter.archive);
    run("pnpm", ["--dir", adapter.directory, "pack", "--out", archivePath]);
    const entries = run("tar", ["-tzf", archivePath], { capture: true })
      .trim()
      .split("\n");
    const manifest = JSON.parse(
      readFileSync(path.join(root, adapter.directory, "package.json"), "utf8"),
    );
    const binaryTargets = Object.values(manifest.bin ?? {});
    if (binaryTargets.length === 0) {
      throw new Error(`${adapter.name} does not declare a packaged binary.`);
    }
    for (const binaryTarget of binaryTargets) {
      const packedPath = `package/${binaryTarget}`;
      if (!entries.includes(packedPath)) {
        throw new Error(`${adapter.name} pack is missing ${packedPath}.`);
      }
    }
    if (!entries.includes("package/package.json")) {
      throw new Error(`${adapter.name} pack is missing package/package.json.`);
    }

    const extractionDirectory = path.join(
      temporaryDirectory,
      `${adapter.archive}-contents`,
    );
    run("mkdir", ["-p", extractionDirectory]);
    run("tar", ["-xzf", archivePath, "-C", extractionDirectory]);
    for (const binaryTarget of binaryTargets) {
      run("node", ["--check", path.join(extractionDirectory, "package", binaryTarget)]);
    }
    console.log(`${adapter.name}: packaged binary verified.`);
  }
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}
