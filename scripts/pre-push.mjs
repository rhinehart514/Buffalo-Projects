#!/usr/bin/env node
// Lefthook pre-push gate. Git writes one line per pushed ref on stdin:
//   <local ref> <local sha> <remote ref> <remote sha>
// Pushes that only delete refs skip every check. Otherwise this runs the
// typecheck, workspace lint, and only the unit tests related to what changed
// since the remote (or origin/main for a new branch). The full gate is
// `pnpm verify`; set LEFTHOOK=0 to bypass in an emergency.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ZERO_SHA = /^0+$/u;

export function parsePushedRefs(stdin) {
  return stdin
    .split(/\r?\n/u)
    .map((line) => line.trim().split(/\s+/u))
    .filter((parts) => parts.length === 4)
    .map(([localRef, localSha, remoteRef, remoteSha]) => ({
      localRef,
      localSha,
      remoteRef,
      remoteSha,
      deletes: ZERO_SHA.test(localSha),
    }));
}

function git(args) {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : null;
}

function commitExists(sha) {
  return git(["cat-file", "-e", `${sha}^{commit}`]) !== null;
}

/** The commit this push should be compared against. */
export function comparisonBase(refs, resolveGit = git, exists = commitExists) {
  const pushed = refs.filter((ref) => !ref.deletes);
  const head = pushed[0]?.localSha ?? "HEAD";
  for (const ref of pushed) {
    if (!ZERO_SHA.test(ref.remoteSha) && exists(ref.remoteSha)) {
      return resolveGit(["merge-base", ref.localSha, ref.remoteSha]);
    }
  }
  for (const candidate of ["origin/main", "main"]) {
    const base = resolveGit(["merge-base", head, candidate]);
    if (base) return base;
  }
  return resolveGit(["rev-parse", `${head}^`]);
}

function run(label, command, args) {
  const started = Date.now();
  process.stdout.write(`\n> pre-push: ${label}\n`);
  const result = spawnSync(command, args, { cwd: ROOT, stdio: "inherit" });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (result.status !== 0) {
    process.stderr.write(`pre-push: ${label} failed after ${seconds}s.\n`);
    process.exit(result.status ?? 1);
  }
  process.stdout.write(`pre-push: ${label} passed in ${seconds}s.\n`);
}

function main() {
  // A manual run from a terminal has no refs: compare HEAD with origin/main.
  let stdin = "";
  if (!process.stdin.isTTY) {
    try {
      stdin = readFileSync(0, "utf8");
    } catch {
      stdin = "";
    }
  }
  const refs = parsePushedRefs(stdin);
  if (refs.length > 0 && refs.every((ref) => ref.deletes)) {
    process.stdout.write("pre-push: only deleting refs; nothing to check.\n");
    return;
  }

  const base = comparisonBase(refs);
  const changed = base
    ? (git(["diff", "--name-only", `${base}...HEAD`]) ?? "")
        .split("\n")
        .filter(Boolean)
    : null;
  if (changed && changed.length === 0) {
    process.stdout.write("pre-push: no changed files since the remote.\n");
    return;
  }
  process.stdout.write(
    `pre-push: comparing against ${base ?? "(unknown base: running everything)"}; ${changed?.length ?? "all"} changed files.\n`,
  );

  const started = Date.now();
  run("typecheck", "pnpm", ["typecheck"]);
  run("workspace lint", "pnpm", ["lint:workspace"]);
  run("anti-slop ratchet", "pnpm", ["lint:anti-slop"]);

  const touches = (prefix) =>
    !changed || changed.some((file) => file.startsWith(prefix));
  const changedArgs = base ? ["--changed", base] : [];
  if (touches("apps/web/") || touches("packages/")) {
    run("web unit tests related to the change", "pnpm", [
      "--filter",
      "@buffalo/web",
      "exec",
      "vitest",
      "run",
      "--fileParallelism",
      ...changedArgs,
      "--passWithNoTests",
    ]);
  }
  if (touches("packages/") || touches("apps/cli/") || touches("apps/mcp/")) {
    run("package unit tests related to the change", "pnpm", [
      "exec",
      "vitest",
      "run",
      "--config",
      "vitest.packages.config.ts",
      ...changedArgs,
      "--passWithNoTests",
    ]);
  }
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  process.stdout.write(
    `\npre-push: all checks passed in ${seconds}s. Run \`pnpm verify\` before merging to main.\n`,
  );
}

const invokedPath = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : null;
if (invokedPath === import.meta.url) main();
