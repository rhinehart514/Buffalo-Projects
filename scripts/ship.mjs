#!/usr/bin/env node
// One command from local change to live: commit the named paths, push (the
// pre-push hook typechecks), open the PR and turn on auto-merge. CI is the
// gate; when it passes GitHub merges, and .github/workflows/deploy.yml rolls
// main out right away and confirms it live. Nobody waits.
//
//   mise exec -- pnpm ship -m "feat(jobs): ..." -m "why, and what you tested" -- <paths>
//   mise exec -- pnpm ship                    already committed: push and PR
//
// The first -m is the title, one line. The rest is the PR's body. Flags:
// --title "<PR title>" (default: the commit subject), --no-merge (open the PR
// without auto-merge), --anyway (another open PR or a newer commit on main
// touches the same files, and this one is still wanted), --dry-run (print what
// would run).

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

/** A title people can read in a list. Longer ones were cut off by GitHub, 94 times. */
const TITLE_MAX = 72;
const EXAMPLE = '-m "fix(events): leave out a missing venue" -m "Sharing an event with no venue said \\"at null\\". Now it names only the title and time. Tested with and without a venue."';

export function titleProblem(title) {
  return title.length > TITLE_MAX
    ? `ship: the title is ${title.length} characters; keep it to ${TITLE_MAX}. Name the one change people will notice, and put the rest in a second -m:\n  ${EXAMPLE}`
    : undefined;
}

/** What a commit message says below its subject, without the trailers. */
export function messageBody(message) {
  return message
    .split("\n")
    .slice(1)
    .filter((line) => !/^(co-authored-by|signed-off-by):/iu.test(line))
    .join("\n")
    .trim();
}

/** CI runs the pinned Node, so any release of the same major can ship. */
export function nodeProblem(running, wanted) {
  return running.split(".")[0] === wanted.split(".")[0]
    ? undefined
    : `ship: needs Node ${wanted.split(".")[0]}, this is ${running}. Run: mise exec -- pnpm ship …`;
}

/**
 * The files that show two changes do the same work. Half of all pull requests
 * touch the shared docs, so those count only when nothing but docs changed.
 */
export function telling(files) {
  const code = files.filter((file) => !/\.md$|^pnpm-lock\.yaml$/u.test(file));
  return code.length > 0 ? code : files;
}

/** Open pull requests, other than this branch's, that change any of these files. */
export function overlapping(pulls, files, branch) {
  return pulls.flatMap((pull) => {
    const shared = pull.files.map((file) => file.path).filter((path) => files.includes(path));
    return pull.headRefName === branch || shared.length === 0 ? [] : [{ ...pull, shared }];
  });
}

export function parseArgs(argv) {
  const separator = argv.indexOf("--");
  const flags = separator === -1 ? argv : argv.slice(0, separator);
  const paths = separator === -1 ? [] : argv.slice(separator + 1);
  const value = (name) => {
    const index = flags.indexOf(name);
    return index === -1 ? undefined : flags[index + 1];
  };
  const message =
    flags.flatMap((flag, index) => (flag === "-m" || flag === "--message" ? [flags[index + 1] ?? ""] : [])).join("\n\n") || undefined;
  if (message !== undefined && !CONVENTIONAL.test(message)) {
    throw new Error("ship: -m must be `type(scope): what` (feat, fix, refactor, perf, docs, test, chore, ci, build, style, revert)");
  }
  if (message !== undefined) {
    const problem =
      titleProblem(value("--title") ?? message.split("\n")[0]) ??
      (messageBody(message) ? undefined : `ship: say what was wrong, what changed and what you tested, in a second -m:\n  ${EXAMPLE}`);
    if (problem) throw new Error(problem);
  }
  return {
    message,
    title: value("--title"),
    merge: !flags.includes("--no-merge"),
    anyway: flags.includes("--anyway"),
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
  const wrongNode = nodeProblem(process.version.slice(1), wanted);
  if (wrongNode) {
    process.stderr.write(`${wrongNode}\n`);
    process.exit(1);
  }

  if (options.paths.length > 0 && !options.message) {
    process.stderr.write('ship: name the commit: pnpm ship -m "type(scope): what changed" -m "why, and what you tested" -- <paths>\n');
    process.exit(1);
  }

  if (!options.message && !options.title) {
    const problem = titleProblem(git(["log", "-1", "--format=%s"]));
    if (problem) {
      process.stderr.write(`${problem}\n`);
      process.exit(1);
    }
  }

  git(["fetch", "--quiet", "origin", "main"]);
  let branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
  if (!options.anyway) {
    // Fifteen PRs were closed because the same work had merged after their checkout was made.
    const newer = (files) => (files.length > 0 ? git(["log", "--format=  %h %s", "HEAD..origin/main", "--", ...files]) : "");
    const list = spawnSync("gh", ["pr", "list", "--state", "open", "--limit", "100", "--json", "number,title,headRefName,files"], { cwd: ROOT, encoding: "utf8" });
    const files = telling([
      git(["diff", "--name-only", "origin/main...HEAD"]),
      ...(options.paths.length > 0 ? [git(["diff", "--name-only", "HEAD", "--", ...options.paths]), git(["ls-files", "--others", "--exclude-standard", "--", ...options.paths])] : []),
    ].flatMap((names) => names.split("\n")).filter(Boolean));
    const merged = newer(files);
    if (merged) {
      process.stderr.write(`ship: main has changed these files since this checkout. Read it first (git show <commit>): if it does the same thing, stop and say so; if not, bring it in first (git merge origin/main), check again and ship.\n${merged}\n`);
      process.exit(1);
    }
    const pulls = list.status === 0 ? overlapping(JSON.parse(list.stdout || "[]"), files, branch) : [];
    if (list.status !== 0) process.stdout.write("ship: couldn't list open pull requests, so none were compared.\n");
    if (pulls.length > 0) {
      const lines = pulls.map((pull) => `  #${pull.number} ${pull.title}\n    ${pull.shared.join(", ")}`).join("\n");
      process.stderr.write(`ship: an open pull request already changes these files. Read it first (gh pr diff <number>): if it does the same thing, stop and say so; if not, ship again with --anyway.\n${lines}\n`);
      process.exit(1);
    }
  }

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

  const ahead = Number(git(["rev-list", "--count", "origin/main..HEAD"]));
  if (ahead === 0 && !options.dryRun) {
    process.stderr.write("ship: this branch has nothing that main lacks.\n");
    process.exit(1);
  }

  // The pre-push hook typechecks; CI runs everything else on the PR.
  run("git", ["push", "--set-upstream", "origin", `HEAD:refs/heads/${branch}`]);

  const subjects = git(["log", "--format=- %s", "origin/main..HEAD"]);
  const message = options.message ?? git(["log", "--format=%B", "origin/main..HEAD"]);
  const title = options.title ?? (options.message ?? git(["log", "-1", "--format=%s"])).split("\n")[0];
  const several = subjects.includes("\n") ? `\n\n${subjects}` : "";
  const body = `${messageBody(message) || subjects}${several}\n\nShipped with \`pnpm ship\`: CI gates the merge, and deploy.yml rolls it out right away and confirms it live.`;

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
