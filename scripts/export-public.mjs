#!/usr/bin/env node
/**
 * Builds the public mirror of the builder tools from a committed ref of this
 * private repo, so the public repo never sees the web app, the data snapshots
 * or this repo's history.
 *
 *   node scripts/export-public.mjs                       # export origin/main to a temp dir and scan it
 *   node scripts/export-public.mjs --ref <ref> --out <dir>
 *   node scripts/export-public.mjs --push <clone-of-public-repo>
 *
 * Only paths in INCLUDE leave. Every exported file is scanned for FORBIDDEN
 * content and by gitleaks for secrets; a hit, or a scan that did not finish,
 * stops the export before anything is pushed. --push replaces the clone's tree
 * with the export, commits it as one sync commit, and pushes whatever the clone
 * has not published yet.
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export const PUBLIC_REPO = "rhinehart514/buffalo-projects-mcp";
export const MCP_URL = "https://buffaloprojects.com/mcp";
export const PRIVATE_REPO_URL = "github.com/rhinehart514/Buffalo-Projects";

export const INCLUDE = [
  "apps/mcp",
  "apps/cli",
  "packages/project-client",
  "packages/schema",
  "plugins/buffalo-discovery",
  "tools/oxlint",
  "scripts/clean-package-dist.mjs",
  "scripts/rewrite-relative-esm-imports.mjs",
  "LICENSE",
  "SECURITY.md",
  ".nvmrc",
];

// Inside INCLUDE but built from the private web app.
export const EXCLUDE = [
  "apps/mcp/scripts/build-discovery-app.mjs",
  "apps/mcp/scripts/build-discovery-app.test.mjs",
  // The local card workbench and its sample data: dev-only, built from the web app.
  "apps/mcp/scripts/cards.mjs",
  "apps/mcp/src/app/fixtures/",
];

/** A path the mirror leaves out: an EXCLUDE file, or anything under an EXCLUDE folder (ending in "/"). */
export const isExcluded = (file) =>
  EXCLUDE.some((path) => (path.endsWith("/") ? file.startsWith(path) : file === path));

/** Content that must never reach the public repo, with the reason shown on a hit. */
export const FORBIDDEN = [
  { pattern: /43\s?north|techbuffalo|bootsector/i, reason: "names a neighbor" },
  { pattern: /\/Users\/(?!example\b)[a-z]/i, reason: "home path" },
  {
    pattern: /[\w.+-]+@(gmail|icloud|yahoo|outlook|hotmail)\.com/i,
    reason: "personal email",
  },
  { pattern: /refresh\.env|PROFILES_BETA_EMAILS/, reason: "private ops detail" },
  { pattern: /\bfounder\//, reason: "points at founder notes" },
  { pattern: /\[SENSITIVE\]/, reason: "pulled env value" },
  { pattern: /github\.com\/rhinehart514\/Buffalo-Projects\b/, reason: "links the private repo" },
  {
    pattern: /(\.\.\/)+web\/|apps\/web\/(src|scripts|app)\//,
    reason: "reaches into the private web app",
  },
];

export function findForbidden(file, text) {
  return FORBIDDEN.filter(({ pattern }) => pattern.test(text)).map(({ reason }) => `${file}: ${reason}`);
}

/** Keeps only the tsconfig path aliases whose source was exported. */
export function prunePaths(paths, exists) {
  return Object.fromEntries(
    Object.entries(paths).filter(([, [source]]) => exists(source.split("/*")[0])),
  );
}

const git = (args, cwd) =>
  execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "node_modules" || name === ".git") return [];
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

export function rootFiles(ref, repoRoot) {
  const rootPackage = JSON.parse(git(["show", `${ref}:package.json`], repoRoot));
  const plugin = JSON.parse(
    git(["show", `${ref}:plugins/buffalo-discovery/plugin.json`], repoRoot),
  );
  return {
    "package.json": `${JSON.stringify(
      {
        name: "buffalo-projects-mcp-workspace",
        private: true,
        packageManager: rootPackage.packageManager,
        engines: rootPackage.engines,
        scripts: {
          build:
            'pnpm --filter "./packages/**" -r --if-present build && pnpm --filter "./apps/*" -r build',
          typecheck: "pnpm build && pnpm -r typecheck",
          test: "vitest run --config vitest.packages.config.ts",
        },
        devDependencies: { vitest: rootPackage.devDependencies.vitest },
        pnpm: rootPackage.pnpm,
      },
      null,
      2,
    )}\n`,
    "pnpm-workspace.yaml": 'packages:\n  - "apps/*"\n  - "packages/*"\n',
    ".gitignore": "node_modules\ndist\n*.log\n.DS_Store\ncoverage\n",
    ".github/workflows/ci.yml": `name: ci
on: [push, pull_request]
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
      - run: corepack enable
      - run: pnpm install --frozen-lockfile
      - run: pnpm build
      - run: pnpm test
      - run: pnpm typecheck
`,
    ".claude-plugin/marketplace.json": `${JSON.stringify(
      {
        $schema: "https://json.schemastore.org/claude-code-marketplace.json",
        name: "buffalo-projects",
        owner: { name: "Buffalo Projects", url: "https://buffaloprojects.com" },
        description: "Buffalo Projects for Claude Code: your projects and account, plus Buffalo and Western New York jobs, events and funding.",
        plugins: [
          {
            name: "buffalo-projects",
            source: "./plugins/buffalo-discovery",
            description: plugin.description,
            version: plugin.version,
            homepage: "https://buffaloprojects.com/developers",
            license: plugin.license,
            keywords: plugin.keywords,
            mcpServers: { buffalo: { type: "http", url: `${MCP_URL}?via=claude-plugin` } },
          },
        ],
      },
      null,
      2,
    )}\n`,
    "gemini-extension.json": `${JSON.stringify(
      {
        name: "buffalo-projects",
        version: plugin.version,
        description: plugin.description,
        mcpServers: { buffalo: { httpUrl: `${MCP_URL}?via=gemini-extension` } },
      },
      null,
      2,
    )}\n`,
    "README.md": `# Buffalo Projects MCP and CLI

The agent tools for [Buffalo Projects](https://buffaloprojects.com), the live, sourced record of startups, builders and opportunities in Buffalo and Western New York.

## Connect

One remote MCP server: \`${MCP_URL}\` (Streamable HTTP). Every call needs a free Buffalo Projects account; your client opens sign-in the first time. Setup for every client: [buffaloprojects.com/developers](https://buffaloprojects.com/developers).

- Claude Code: \`claude plugin marketplace add ${PUBLIC_REPO}\`, then \`claude plugin install buffalo-projects@buffalo-projects\`
- Gemini CLI: \`gemini extensions install https://github.com/${PUBLIC_REPO}\`
- Any other client: add \`${MCP_URL}\` as a remote server and sign in.

The JSON API and open data files need no key: see [the developer docs](https://buffaloprojects.com/developers).

## What's here

- \`apps/mcp\`: the project record tools the server runs.
- \`apps/cli\`: the \`buffalo\` command.
- \`packages/*\`: the shared schema and HTTP client both use.
- \`plugins/buffalo-discovery\`: the plugin for finding Buffalo jobs, events and open startup funding from an AI assistant (Claude Code, Codex, ChatGPT).
- \`tools/oxlint\`: lint rules we use to keep agent-written TypeScript honest.

## Develop

\`\`\`bash
corepack enable
pnpm install
pnpm build
pnpm test
\`\`\`

## How this repo works

This repo is a one-way mirror of the tools in the private Buffalo Projects source. Issues and pull requests are welcome here; accepted changes are applied upstream and arrive in the next sync.
`,
  };
}

export function exportPublic({ ref = "origin/main", out, repoRoot }) {
  mkdirSync(out, { recursive: true });
  if (readdirSync(out).length > 0) throw new Error(`${out} is not empty`);

  const archive = spawnSync("git", ["archive", "--format=tar", ref, "--", ...INCLUDE], {
    cwd: repoRoot,
    maxBuffer: 1 << 30,
  });
  if (archive.status !== 0) throw new Error(archive.stderr.toString());
  execFileSync("tar", ["-x", "-C", out], { input: archive.stdout });
  for (const path of EXCLUDE) rmSync(join(out, path), { force: true, recursive: true });

  const tsconfig = JSON.parse(git(["show", `${ref}:tsconfig.base.json`], repoRoot));
  tsconfig.compilerOptions.paths = prunePaths(tsconfig.compilerOptions.paths, (path) => {
    try {
      statSync(join(out, path));
      return true;
    } catch {
      return false;
    }
  });
  writeFileSync(join(out, "tsconfig.base.json"), `${JSON.stringify(tsconfig, null, 2)}\n`);

  const vitestConfig = git(["show", `${ref}:vitest.packages.config.ts`], repoRoot).replace(
    /\n\s*"scripts\/status\/\*\*\/\*\.test\.mjs",/,
    "",
  );
  writeFileSync(join(out, "vitest.packages.config.ts"), vitestConfig);

  for (const [path, text] of Object.entries(rootFiles(ref, repoRoot))) {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), text);
  }
  for (const manifest of ["apps/mcp/package.json", "apps/cli/package.json"]) {
    const path = join(out, manifest);
    const pkg = JSON.parse(readFileSync(path, "utf8"));
    pkg.repository = { ...pkg.repository, url: `git+https://github.com/${PUBLIC_REPO}.git` };
    writeFileSync(path, `${JSON.stringify(pkg, null, 2)}\n`);
  }
  execFileSync("pnpm", ["install", "--lockfile-only", "--ignore-scripts"], { cwd: out, stdio: "ignore" });

  const hits = walk(out).flatMap((path) => {
    const bytes = readFileSync(path);
    if (bytes.includes(0)) return [];
    // Links to this private repo would 404 for the public.
    const text = bytes.toString("utf8").replaceAll(PRIVATE_REPO_URL, `github.com/${PUBLIC_REPO}`);
    writeFileSync(path, text);
    return findForbidden(relative(out, path), text);
  });
  const gitleaks = spawnSync("gitleaks", ["dir", out, "--no-banner", "--redact", "--exit-code", "3"], {
    encoding: "utf8",
  });
  const scanProblem = gitleaksProblem(gitleaks);
  if (scanProblem) hits.push(scanProblem);
  if (hits.length > 0) {
    throw new Error(`Export stopped. Remove these before publishing:\n${hits.join("\n")}`);
  }
  return git(["rev-parse", "--short", ref], repoRoot).trim();
}

/** Only a scan that ran to completion and found nothing lets the export through. */
export function gitleaksProblem({ error, status, signal, stdout = "", stderr = "" }) {
  if (error) return "gitleaks did not start; install it before exporting";
  if (status === 0) return null;
  if (status === 3) return `gitleaks found secrets:\n${stdout}${stderr}`;
  return `gitleaks did not finish (${signal ?? `exit ${status}`}):\n${stderr}`;
}

export function pushExport({ out, clone, sourceSha }) {
  for (const name of readdirSync(clone)) {
    if (name !== ".git") rmSync(join(clone, name), { recursive: true, force: true });
  }
  cpSync(out, clone, { recursive: true });
  git(["add", "-A"], clone);
  const changed = git(["status", "--porcelain"], clone).trim() !== "";
  if (changed) git(["commit", "-m", `Sync from source ${sourceSha}`], clone);
  // Push even with nothing new: an earlier run may have committed and failed to push.
  git(["push", "origin", "HEAD"], clone);
  return changed;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const option = (name) => {
    const index = args.indexOf(name);
    return index === -1 ? undefined : args[index + 1];
  };
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const out = option("--out") ?? mkdtempSync(join(tmpdir(), "buffalo-public-"));
  const clone = option("--push");
  try {
    const sourceSha = exportPublic({ ref: option("--ref"), out, repoRoot });
    console.log(`Exported ${sourceSha} to ${out}; scan clean.`);
    if (clone) {
      const changed = pushExport({ out, clone, sourceSha });
      console.log(changed ? `Pushed ${sourceSha} to the mirror.` : "Mirror already matches; pushed any pending commit.");
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
