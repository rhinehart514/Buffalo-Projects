import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { maintainerNames, reviewPullRequest } from "./check-pr-privacy.mjs";

function event(title = "Fix local setup", body = "For the maintainer") {
  return { pull_request: { title, body } };
}

test("derives private names from owner-associated base authors without treating account handles as names", () => {
  assert.deepEqual(
    maintainerNames("fixture-owner", [
      { name: "Fixture Person", email: "fixture-owner@gmail.com" },
      {
        name: "Fixture Person",
        email: "123+fixture-owner@users.noreply.github.com",
      },
      {
        name: "fixture-owner",
        email: "fixture-owner@users.noreply.github.com",
      },
      { name: "Another Contributor", email: "other@example.invalid" },
    ]),
    ["Fixture Person", "Fixture"],
  );
});

test("finds owner names case-insensitively without matching longer words or exposing values", () => {
  const result = reviewPullRequest(
    event(
      "Fix for Fixture Person",
      "Before deployment (FIXTURE)\nFixtureland stays unchanged",
    ),
    ["Fixture Person", "Fixture"],
  );
  assert.deepEqual(result, [
    { field: "title", line: 1, rule: "maintainer-name" },
    { field: "body", line: 1, rule: "maintainer-name" },
  ]);
  assert.doesNotMatch(JSON.stringify(result), /Fixture|Person/u);
});

test("personal contact and local paths fail while business contact, fixture addresses and repository links pass", () => {
  assert.deepEqual(
    reviewPullRequest(
      event(
        "Fix setup",
        "private-contact@gmail.com\n/Users/private-person/code\nC:\\Users\\private-person\\code",
      ),
    ),
    [
      { field: "body", line: 1, rule: "personal-email" },
      { field: "body", line: 2, rule: "home-path" },
      { field: "body", line: 3, rule: "home-path" },
    ],
  );
  assert.deepEqual(
    reviewPullRequest(
      event(
        "Fix setup",
        "hi@business.example\nfixture@example.invalid\nhttps://github.com/fixture-owner/repo\nhttps://api.github.com/users/fixture-owner",
      ),
    ),
    [],
  );
});

test("a new PR with a null body passes; malformed events fail without exposing their values", () => {
  assert.deepEqual(reviewPullRequest(event("Fix setup", null)), []);
  for (const value of [
    null,
    {},
    { pull_request: { title: "private", body: 42 } },
    { pull_request: { title: [], body: "private" } },
  ]) {
    assert.throws(
      () => reviewPullRequest(value),
      /Invalid pull request event/u,
    );
  }
});

test("home paths inside Markdown code, links and file URLs are detected", () => {
  assert.deepEqual(
    reviewPullRequest(
      event(
        "Setup",
        "`/Users/unrelated-person/code`\n[log](/home/unrelated-person/code)\nfile:///Users/unrelated-person/code\n`C:\\Users\\unrelated-person\\code`\nfile:///C:/Users/unrelated-person/code\n[log](file:///C:/Users/unrelated-person/code)\n<C:\\Users\\unrelated-person\\code>",
      ),
    ),
    [1, 2, 3, 4, 5, 6, 7].map((line) => ({
      field: "body",
      line,
      rule: "home-path",
    })),
  );
});

const checker = fileURLToPath(
  new URL("./check-pr-privacy.mjs", import.meta.url),
);

function cliFixture(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "pr-privacy-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")),
  );
  function git(...args) {
    const result = spawnSync("git", args, { cwd: dir, env, encoding: "utf8" });
    assert.equal(result.status, 0, "Fixture Git operation failed");
    return result.stdout.trim();
  }
  git("init", "--quiet");
  git("config", "user.name", "Fixture Person");
  git("config", "user.email", "fixture-owner@example.invalid");
  git("config", "commit.gpgsign", "false");
  git(
    "-c",
    "core.hooksPath=/dev/null",
    "commit",
    "--quiet",
    "--allow-empty",
    "-m",
    "Trusted base",
  );
  const base = git("rev-parse", "HEAD");
  git("config", "user.name", "Injected Author");
  git(
    "-c",
    "core.hooksPath=/dev/null",
    "commit",
    "--quiet",
    "--allow-empty",
    "-m",
    "Incoming branch",
  );
  function run(title, body = null, overrides = {}, extraEnv = {}) {
    const payload = {
      repository: { owner: { login: "fixture-owner" } },
      pull_request: { title, body, base: { sha: base } },
      ...overrides,
    };
    const eventPath = path.join(dir, "event.json");
    writeFileSync(eventPath, JSON.stringify(payload));
    return spawnSync(process.execPath, [checker, eventPath], {
      cwd: dir,
      env: { ...env, ...extraEnv },
      encoding: "utf8",
    });
  }
  return { run, dir };
}

test("CLI derives identities only from trusted base, ignoring incoming authors and Git environment overrides", (t) => {
  const { run, dir } = cliFixture(t);
  const incoming = run("Change requested by Injected Author");
  assert.equal(incoming.status, 0);
  assert.match(incoming.stdout, /0 findings/u);
  const trusted = run(
    "Change requested by Fixture Person",
    null,
    {},
    {
      GIT_DIR: path.join(dir, "untrusted-missing-repository"),
    },
  );
  assert.equal(trusted.status, 1);
  assert.match(trusted.stdout, /title:1 maintainer-name/u);
  assert.doesNotMatch(
    trusted.stdout + trusted.stderr,
    /Fixture|Person|Injected/u,
  );
});

test("CLI reports field and line without copying sensitive input", (t) => {
  const { run } = cliFixture(t);
  const result = run(
    "Setup",
    "private-contact@gmail.com\n`/Users/private-person/code`",
  );
  assert.equal(result.status, 1);
  assert.match(result.stdout, /body:1 personal-email/u);
  assert.match(result.stdout, /body:2 home-path/u);
  assert.doesNotMatch(
    result.stdout + result.stderr,
    /private-contact|private-person|gmail\.com|\/Users/u,
  );
});

test("CLI fails closed for malformed events and unresolved base history without printing input", (t) => {
  const { run, dir } = cliFixture(t);
  const invalidBody = run("Setup", 42);
  assert.equal(invalidBody.status, 1);
  assert.match(invalidBody.stderr, /PR privacy check unavailable/u);
  for (const overrides of [
    { repository: { owner: { login: "private-invalid-owner!" } } },
    { pull_request: { title: "private-title", body: null } },
    {
      pull_request: {
        title: "private-title",
        body: null,
        base: { sha: "f".repeat(40) },
      },
    },
    {
      pull_request: {
        title: "private-title",
        body: 42,
        base: { sha: "f".repeat(40) },
      },
    },
  ]) {
    const result = run("Setup", null, overrides);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /PR privacy check unavailable/u);
    assert.doesNotMatch(result.stdout + result.stderr, /private-|ffff/u);
  }
  const missing = spawnSync(process.execPath, [checker], {
    cwd: os.tmpdir(),
    env: { ...process.env, GITHUB_EVENT_PATH: "" },
    encoding: "utf8",
  });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /PR privacy check unavailable/u);
  const malformedPath = path.join(dir, "malformed-event.json");
  writeFileSync(malformedPath, '{"private-incomplete-input":');
  for (const eventPath of [
    malformedPath,
    path.join(dir, "missing-event.json"),
  ]) {
    const result = spawnSync(process.execPath, [checker, eventPath], {
      cwd: dir,
      encoding: "utf8",
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /PR privacy check unavailable/u);
    assert.doesNotMatch(
      result.stdout + result.stderr,
      /private-incomplete-input|malformed-event|missing-event/u,
    );
  }
});
