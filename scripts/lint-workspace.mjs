import { readdirSync, existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { keyReaderErrors, personWideErrors, routeFiles, sourceFiles } from "./person-wide-routes.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));

/** A dev server with a custom NEXT_DIST_DIR appends its types folder to the committed tsconfig. */
export function tsconfigLeaks(path, tsconfig) {
  return (tsconfig.include ?? [])
    .filter((entry) => entry.startsWith(".next-") || entry.includes("node_modules/.cache"))
    .map((entry) => `${path}: remove ${entry}; a local dev server added it`);
}

export function openAiDependencies(path, pkg) {
  const fields = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];
  return fields
    .flatMap((field) => Object.keys(pkg[field] ?? {}))
    .filter((name) => /openai/iu.test(name))
    .map((name) => `${path}: ${name}: No OpenAI dependency (docs/architecture.md, Reading sources)`);
}

// pnpm's own commands; `pnpm run <x>` and anything else name a script.
const PNPM_BUILTINS = new Set(["add", "audit", "create", "dlx", "exec", "i", "install", "link", "list", "ls", "outdated", "pack", "publish", "rebuild", "remove", "store", "update", "why"]);

/** Every `pnpm <script>` in backticks or a code fence names a script that exists where it runs. */
export function docCommandErrors(path, text, rootScripts, webScripts) {
  // A doc that says its paths are relative to apps/web runs bare pnpm there.
  const bareScripts = text.includes("relative to `apps/web`") ? webScripts : rootScripts;
  const errors = [];
  let fenced = false;
  text.split("\n").forEach((line, index) => {
    if (line.trimStart().startsWith("```")) return void (fenced = !fenced);
    const code = fenced ? [line] : [...line.matchAll(/`([^`]+)`/gu)].map((match) => match[1]);
    for (const span of code) {
      for (const [, filter, run, script] of span.matchAll(/\bpnpm(?:\s+--filter\s+(\S+))?\s+(run\s+)?([a-z][a-z0-9:-]*)/gu)) {
        if (!run && PNPM_BUILTINS.has(script)) continue;
        const at = `${path}:${index + 1}`;
        if (filter === "@buffalo/web") {
          if (!webScripts.includes(script)) errors.push(`${at}: \`pnpm --filter @buffalo/web ${script}\`: no such script in apps/web/package.json`);
        } else if (filter === undefined && !bareScripts.includes(script)) {
          errors.push(bareScripts === rootScripts && webScripts.includes(script)
            ? `${at}: \`pnpm ${script}\` is not a root script; write \`pnpm --filter @buffalo/web ${script}\``
            : `${at}: \`pnpm ${script}\`: no such script`);
        }
      }
    }
  });
  return errors;
}

/**
 * Every backticked source file a doc names (`projectRecord/core.ts`, `scripts/ship.mjs`) is a tracked file:
 * the whole path, or the end of one, so docs may drop `apps/web/src/`. A moved file leaves the doc pointing nowhere.
 */
export function docPathErrors(path, text, trackedFiles) {
  const errors = [];
  text.split("\n").forEach((line, index) => {
    for (const [, ref] of line.matchAll(/`([\w.@()[\]-]+(?:\/[\w.@()[\]-]+)*\.(?:ts|tsx|mjs|js|css))`/gu)) {
      if (!trackedFiles.some((file) => file === ref || file.endsWith(`/${ref}`)))
        errors.push(`${path}:${index + 1}: \`${ref}\` names no tracked file; point it at the file's current path or drop it`);
    }
  });
  return errors;
}

/** Taken out of a checkout whose agent is being tested, because it holds the answers. */
const WITHHELD = "scripts/agent-eval";

/** Every relative link in a doc opens a file or folder that exists, or one withheld from this checkout. */
export function docLinkErrors(path, text, exists) {
  const errors = [];
  text.split("\n").forEach((line, index) => {
    for (const [, target] of line.matchAll(/\]\(([^)\s#]+)(?:#[^)\s]*)?\)/gu)) {
      if (/^(?:[a-z]+:|\/)/u.test(target)) continue;
      const file = join(dirname(path), target);
      if (file.startsWith(`${WITHHELD}/`) && !exists(WITHHELD)) continue;
      if (!exists(file)) errors.push(`${path}:${index + 1}: link to ${target} opens nothing; point it at the file's current path or drop it`);
    }
  });
  return errors;
}

/** Baseline keys name files; a moved or deleted file leaves a key nothing matches. */
export function staleBaselineKeys(path, baseline, exists) {
  const entries = [...Object.values(baseline.categories ?? {}).flat(), ...(baseline.suppressions ?? [])];
  const files = new Set(entries.map((entry) => entry.file));
  return [...files].filter((file) => !exists(file)).map((file) => `rename or remove key ${file} in ${path}`);
}

function workspaceChecks() {
  const packageDirs = readFileSync(join(ROOT, "pnpm-workspace.yaml"), "utf8")
    .split("\n")
    .flatMap((line) => /^\s+-\s+"?([^"\s]+)\/\*"?\s*$/u.exec(line)?.[1] ?? [])
    .flatMap((dir) => readdirSync(join(ROOT, dir)).map((name) => `${dir}/${name}`));
  const manifests = ["package.json", ...packageDirs.map((dir) => `${dir}/package.json`)].filter((path) => existsSync(join(ROOT, path)));
  const skills = readdirSync(join(ROOT, ".claude/skills")).map((name) => `.claude/skills/${name}/SKILL.md`);
  const docs = [
    "AGENTS.md",
    "DESIGN.md",
    "README.md",
    ...["docs", "docs/agents", "scripts/agent-eval", "scripts/agent-eval/conversations"].filter((dir) => existsSync(join(ROOT, dir))).flatMap((dir) => readdirSync(join(ROOT, dir)).filter((name) => name.endsWith(".md")).map((name) => `${dir}/${name}`)),
    ...skills,
  ];
  const rootScripts = Object.keys(readJson("package.json").scripts);
  const webScripts = Object.keys(readJson("apps/web/package.json").scripts);
  const trackedFiles = spawnSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" }).stdout.split("\n").filter(Boolean);
  return [
    ...tsconfigLeaks("apps/web/tsconfig.json", readJson("apps/web/tsconfig.json")),
    ...manifests.flatMap((path) => openAiDependencies(path, readJson(path))),
    ...docs.filter((path) => existsSync(join(ROOT, path))).flatMap((path) => docCommandErrors(path, readFileSync(join(ROOT, path), "utf8"), rootScripts, webScripts)),
    ...docs.filter((path) => existsSync(join(ROOT, path))).flatMap((path) => docPathErrors(path, readFileSync(join(ROOT, path), "utf8"), trackedFiles)),
    ...docs.filter((path) => existsSync(join(ROOT, path))).flatMap((path) => docLinkErrors(path, readFileSync(join(ROOT, path), "utf8"), (target) => existsSync(join(ROOT, target)))),
    ...personWideErrors(routeFiles(ROOT)),
    ...keyReaderErrors(sourceFiles(ROOT)),
    ...staleBaselineKeys(".anti-slop-baseline.json", readJson(".anti-slop-baseline.json"), (file) => existsSync(join(ROOT, file))),
    ...staleBaselineKeys("apps/web/scripts/ui-drift-baseline.json", readJson("apps/web/scripts/ui-drift-baseline.json"), (file) => existsSync(join(ROOT, "apps/web", file))),
  ];
}

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit", cwd: ROOT });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function main() {
  const errors = workspaceChecks();
  if (errors.length > 0) {
    process.stderr.write(`${errors.join("\n")}\n`);
    process.exit(1);
  }
  const sourcePaths = [
    "apps/cli/src",
    "apps/mcp/src",
    ...readdirSync(join(ROOT, "packages"))
      .map((name) => `packages/${name}/src`)
      .filter((path) => existsSync(join(ROOT, path))),
    "scripts",
    "tools/oxlint",
  ];
  run("pnpm", ["exec", "oxlint", "--config", ".oxlintrc.tools.json", ...sourcePaths]);
  run("node", ["scripts/check-architecture-boundaries.mjs"]);
  run("node", ["scripts/check-anti-slop-growth.mjs"]);
  run("node", ["scripts/check-live-data-tests.mjs"]);
  // The one run of the UI drift audit in `pnpm check`.
  run("node", ["apps/web/scripts/audit-ui-drift.mjs", "--check"]);
}

const invoked = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : null;
if (invoked === import.meta.url) main();
