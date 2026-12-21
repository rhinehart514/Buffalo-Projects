#!/usr/bin/env node
// One command from local change to live: commit the named paths, push (the
// pre-push hook typechecks), open the PR and turn on auto-merge. CI is the
// gate; when it passes GitHub merges, and .github/workflows/deploy.yml rolls
// main out right away and confirms it live. Nobody waits.
//
//   mise exec -- pnpm ship -m "feat(jobs): ..." -- <paths>
//   mise exec -- pnpm ship                    already committed: push and PR
//
// Flags: --title "<PR title>" (default: the commit subject), --no-merge
// (open the PR without auto-merge), --dry-run (print what would run).

import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// A local `next build` and `next dev` rewrite these; they never ship by accident.
const GENERATED = [
  "apps/web/src/data/job-redirects.json",
  "apps/web/next-env.d.ts",
];

const CONVENTIONAL = /^(feat|fix|refactor|perf|docs|test|chore|ci|build|style|revert)(\([^)]+\))?!?: .+/u;

export function parseArgs(argv) {
  const separator = argv.indexOf("--");
  const flags = separator === -1 ? argv : argv.slice(0, separator);
  const paths = separator === -1 ? [] : argv.slice(separator + 1);
  const value = (name) => {
    const index = flags.indexOf(name);
    return index === -1 ? undefined : flags[index + 1];
  };
  const message = value("-m") ?? value("--message");
  if (message !== undefined && !CONVENTIONAL.test(message)) {
    throw new Error("ship: -m must be `type(scope): what` (feat, fix, refactor, perf, docs, test, chore, ci, build, style, revert)");
  }
  return {
    message,
    title: value("--title"),
    merge: !flags.includes("--no-merge"),
    dryRun: flags.includes("--dry-run"),
    paths,
  };
}

export function branchName(message, now = new Date()) {
  const subject = message.split("\n")[0].replace(/^[a-z]+(\([^)]*\))?!?:\s*/u, "");
  const slug = subject
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-|-$/gu, "")
    .slice(0, 40)
    .replace(/-$/u, "");
  const stamp = now.toISOString().slice(5, 16).replace(/[-:T]/gu, "");
  return `ship/${slug || "change"}-${stamp}`;
}

function git(args, options = {}) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", ...options }).trim();
}

function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  }
  const run = (command, args, extra = {}) => {
    const shown = `${command} ${args.join(" ")}`.split("\n")[0].slice(0, 160);
    process.stdout.write(`\n> ${shown}\n`);
    if (options.dryRun) return "";
    const result = spawnSync(command, args, {
      cwd: ROOT,
      stdio: extra.capture ? ["inherit", "pipe", "inherit"] : "inherit",
      encoding: "utf8",
      env: { ...process.env, ...extra.env },
    });
    if (result.status !== 0) {
      process.stderr.write(`ship: \`${shown}\` failed; nothing after it ran.\n`);
      process.exit(result.status ?? 1);
    }
    return (result.stdout ?? "").trim();
  };

  const wanted = readFileSync(join(ROOT, ".nvmrc"), "utf8").trim();
  if (process.version.slice(1) !== wanted) {
    process.stderr.write(`ship: needs Node ${wanted}. Run: mise exec -- pnpm ship …\n`);
    process.exit(1);
  }

  if (options.paths.length > 0 && !options.message) {
    process.stderr.write('ship: name the commit: pnpm ship -m "type(scope): what changed" -- <paths>\n');
    process.exit(1);
  }

  let branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
  // A worktree made from origin/main is detached and reads as "HEAD". Pushing
  // that made a branch named HEAD, and `gh pr merge HEAD` found the old PR
  // #366 instead of opening one (12/11, 12/21), so it gets a branch too.
  if (branch === "main" || branch === "HEAD") {
    const subject =
      options.message ??
      (branch === "HEAD" ? git(["log", "-1", "--format=%s"]) : undefined);
    if (!subject) {
      process.stderr.write("ship: on main with nothing named to ship. Pass -m and the paths.\n");
      process.exit(1);
    }
    branch = branchName(subject);
    run("git", ["switch", "-c", branch]);
  }

  if (options.paths.length > 0) {
    const generated = options.paths.filter((path) => GENERATED.includes(path));
    if (generated.length > 0) {
      process.stderr.write(`ship: ${generated.join(", ")} are rewritten by local builds; restore them instead of shipping them.\n`);
      process.exit(1);
    }
    // Pathspec commit: only these paths, never another session's work.
    run("git", ["add", "--", ...options.paths]);
    run("git", ["commit", "-m", options.message, "--", ...options.paths]);
    run("git", ["show", "--stat", "--oneline", "HEAD"]);
  }

  git(["fetch", "--quiet", "origin", "main"]);
  const ahead = Number(git(["rev-list", "--count", "origin/main..HEAD"]));
  if (ahead === 0 && !options.dryRun) {
    process.stderr.write("ship: this branch has nothing that main lacks.\n");
    process.exit(1);
  }

  // The pre-push hook typechecks; CI runs everything else on the PR.
  run("git", ["push", "--set-upstream", "origin", `HEAD:refs/heads/${branch}`]);

  const subjects = git(["log", "--format=- %s", "origin/main..HEAD"]);
  const title = options.title ?? git(["log", "-1", "--format=%s"]);
  const body = `${subjects}\n\nShipped with \`pnpm ship\`: CI gates the merge, and deploy.yml rolls it out right away and confirms it live.`;

  // The repository is public: PR text gets the same scan CI's privacy check runs.
  const scratch = mkdtempSync(join(tmpdir(), "ship-"));
  try {
    const event = join(scratch, "event.json");
    writeFileSync(
      event,
      JSON.stringify({
        repository: { owner: { login: "rhinehart514" } },
        pull_request: { title, body, base: { sha: git(["rev-parse", "origin/main"]) } },
      }),
    );
    run("node", ["scripts/check-pr-privacy.mjs", event]);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }

  const existing = spawnSync("gh", ["pr", "view", branch, "--json", "url", "-q", ".url"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  const url =
    existing.status === 0 && existing.stdout.trim()
      ? existing.stdout.trim()
      : run("gh", ["pr", "create", "--base", "main", "--head", branch, "--title", title, "--body", body], { capture: true });

  if (options.merge) {
    // Waits for the required checks (the main ruleset), then squash-merges.
    run("gh", ["pr", "merge", branch, "--auto", "--squash", "--delete-branch"]);
  }
  process.stdout.write(
    `\nship: ${url || "(dry run)"}\n${options.merge ? "Auto-merge is on: it merges when CI passes, then deploy.yml rolls it out right away and confirms it live." : "Opened without auto-merge."}\n`,
  );
}

const invoked = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : null;
if (invoked === import.meta.url) main();
