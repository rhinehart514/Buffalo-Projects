import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  EXCLUDE,
  exportPublic,
  MCP_URL,
  findForbidden,
  gitleaksProblem,
  INCLUDE,
  PRIVATE_REPO_URL,
  PUBLIC_REPO,
  prunePaths,
  pushExport,
} from "./export-public.mjs";

test("a neighbor's name, a home path or a personal email stops the export", () => {
  assert.deepEqual(findForbidden("docs/a.md", 'such as "43North"'), ["docs/a.md: names a neighbor"]);
  assert.deepEqual(findForbidden("a.ts", "cd /Users/someone/x"), ["a.ts: home path"]);
  assert.deepEqual(findForbidden("a.ts", "mail someone@gmail.com"), ["a.ts: personal email"]);
  assert.deepEqual(findForbidden("a.ts", 'import("../../web/scripts/x.mjs")'), [
    "a.ts: reaches into the private web app",
  ]);
});

test("ordinary tool text passes", () => {
  assert.deepEqual(findForbidden("a.ts", 'such as "M&T Bank"; /Users/example/app'), []);
});

test("path aliases for packages that stayed private are dropped", () => {
  const paths = {
    "@buffalo/schema": ["packages/schema/src/index.ts"],
    "@buffalo/core/*": ["packages/core/src/*"],
  };
  const exported = new Set(["packages/schema/src/index.ts", "packages/core/src"]);
  assert.deepEqual(Object.keys(prunePaths(paths, (path) => exported.has(path))), [
    "@buffalo/schema",
    "@buffalo/core/*",
  ]);
});

test("only a gitleaks scan that finished clean lets the export through", () => {
  assert.equal(gitleaksProblem({ status: 0 }), null);
  assert.match(gitleaksProblem({ status: 3, stdout: "leak" }), /found secrets/);
  assert.match(gitleaksProblem({ status: 1, stderr: "bad flag" }), /did not finish \(exit 1\)/);
  assert.match(gitleaksProblem({ status: null, signal: "SIGKILL" }), /did not finish \(SIGKILL\)/);
  assert.match(gitleaksProblem({ error: new Error("ENOENT") }), /did not start/);
});

test("a sync whose push failed is pushed by the next run", () => {
  const root = mkdtempSync(join(tmpdir(), "export-push-"));
  const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const remote = join(root, "remote.git");
  const clone = join(root, "clone");
  const out = join(root, "out");
  git(root, "init", "-q", "--bare", remote);
  git(root, "init", "-q", "-b", "main", clone);
  git(clone, "config", "user.name", "test");
  git(clone, "config", "user.email", "test@example.com");
  git(clone, "remote", "add", "origin", remote);
  mkdirSync(out);
  writeFileSync(join(out, "README.md"), "mirror\n");

  renameSync(remote, `${remote}.away`);
  assert.throws(() => pushExport({ out, clone, sourceSha: "abc1234" }));
  renameSync(`${remote}.away`, remote);

  assert.equal(pushExport({ out, clone, sourceSha: "abc1234" }), false);
  assert.equal(git(remote, "log", "-1", "--format=%s", "main"), "Sync from source abc1234");
});

// The mirror sync runs only after a merge to main, so a comment that names a
// private path used to break it on every push. Scan the same files here so the
// pull request fails instead.
test("the checked-in files the mirror exports pass the scan", () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const excluded = new Set(EXCLUDE);
  const files = execFileSync("git", ["ls-files", "--", ...INCLUDE], {
    cwd: repoRoot,
    encoding: "utf8",
  })
    .split("\n")
    .filter((file) => file && !excluded.has(file));
  const hits = files.flatMap((file) => {
    let bytes;
    try {
      bytes = readFileSync(join(repoRoot, file));
    } catch {
      return []; // Deleted in the working tree.
    }
    if (bytes.includes(0)) return [];
    const text = bytes
      .toString("utf8")
      .replaceAll(PRIVATE_REPO_URL, `github.com/${PUBLIC_REPO}`);
    return findForbidden(file, text);
  });
  assert.deepEqual(hits, []);
});

// The mirror is where Claude Code and Gemini CLI install from: both manifests
// must point at the one server and carry the plugin's own version.
test("the mirror installs as a Claude Code marketplace and a Gemini CLI extension", () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const out = mkdtempSync(join(tmpdir(), "buffalo-export-"));
  after(() => rmSync(out, { recursive: true, force: true }));
  exportPublic({ ref: "HEAD", out, repoRoot });
  const read = (path) => JSON.parse(readFileSync(join(out, path), "utf8"));
  const plugin = read("plugins/buffalo-discovery/plugin.json");
  const [entry] = read(".claude-plugin/marketplace.json").plugins;
  assert.equal(entry.source, "./plugins/buffalo-discovery");
  assert.equal(entry.version, plugin.version);
  assert.ok(entry.mcpServers.buffalo.url.startsWith(`${MCP_URL}?`));
  const gemini = read("gemini-extension.json");
  assert.equal(gemini.version, plugin.version);
  assert.ok(gemini.mcpServers.buffalo.httpUrl.startsWith(`${MCP_URL}?`));
  assert.match(readFileSync(join(out, "README.md"), "utf8"), /needs a free Buffalo Projects account/);
});
