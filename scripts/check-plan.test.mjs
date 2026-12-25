import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPlan } from "./check-plan.mjs";

test("deep checks retain the release obligations without duplicate web typechecks", () => {
  const steps = checkPlan("deep", { eslint: true });
  const commands = steps.map((step) => step.run[1].join(" "));
  for (const required of [
    "test:scripts",
    "lint:anti-slop",
    "lint:workspace",
    "test:tools",
    "verify:adapter-packages",
    "typecheck",
  ]) {
    assert.equal(
      commands.filter((command) => command === required).length,
      1,
      required,
    );
  }
  for (const required of [
    "lint",
    "style:lint",
    "verify:launch-surface",
    "verify:design-system",
    "lint:design-system",
    "cycles",
    "test:rules",
  ]) {
    assert.ok(commands.includes(`--filter @buffalo/web ${required}`), required);
  }
  assert.ok(!commands.some((command) => command.includes("check:deep")));
  const units = steps.find((step) => step.name === "web unit tests");
  assert.ok(units.run[1].includes("--fileParallelism"));
  assert.ok(!units.run[1].includes("--coverage"));
  assert.ok(!commands.includes("--filter @buffalo/web test"));
  // Dead-code and dependency hygiene run nightly, never in the release gate.
  for (const nightly of ["knip", "depcheck"]) {
    assert.ok(!commands.includes(`--filter @buffalo/web ${nightly}`), nightly);
  }
});

test("pre-push typechecks and runs the seconds-long route checks; the PR's CI runs the rest", () => {
  const steps = checkPlan("push", { relatedTo: "base", changed: ["apps/web/x.ts"] });
  assert.deepEqual(steps.map((step) => step.name), [
    "typecheck",
    "launch surface",
    "route layouts",
    "route layout baseline",
  ]);
});

test("deep-extra holds what check:deep adds beside fast checks and unit tests", () => {
  assert.deepEqual(
    checkPlan("deep-extra").map((step) => step.name),
    ["adapter tools", "adapter packages", "web cycles", "web test:rules"],
  );
});

test("hygiene runs dead code and dependency checks", () => {
  const commands = checkPlan("hygiene").map((step) => step.run[1].join(" "));
  assert.deepEqual(commands, [
    "--filter @buffalo/web knip",
    "--filter @buffalo/web depcheck",
  ]);
});

test("deploy test processes retain isolation and preview test selection", () => {
  const steps = checkPlan("deploy", { workers: 2, relatedTo: "previous" });
  assert.ok(
    steps
      .filter((step) => step.name.includes("tests"))
      .every((step) => step.isolated),
  );
  const web = steps.find((step) => step.name === "web unit tests");
  assert.ok(web.run[1].includes("previous"));
  assert.ok(web.run[1].includes("--maxWorkers=2"));
  const packages = steps.find((step) => step.name === "package unit tests");
  assert.ok(!packages.run[1].includes("--changed"));
});

test("quick tests bound cold-start contention and honor an explicit worker limit", () => {
  for (const [options, limit] of [[{}, 4], [{ workers: 2 }, 2]]) {
    const steps = checkPlan("quick", options);
    const tests = steps.filter((step) =>
      ["web unit tests", "package unit tests"].includes(step.name),
    );
    assert.equal(tests.length, 2);
    for (const step of tests) {
      assert.ok(step.run[1].includes(`--maxWorkers=${limit}`));
      assert.ok(step.run[1].includes("--minWorkers=1"));
    }
    const web = tests.find((step) => step.name === "web unit tests");
    assert.ok(web.run[1].includes("--fileParallelism"));
  }
});

test("only ESLint leaves the fast checks when CI runs it in its own job", () => {
  const names = (options) => checkPlan("check", options).map((step) => step.name);
  assert.ok(names({ eslint: true }).includes("web lint"));
  assert.deepEqual(
    names({ eslint: false }),
    names({ eslint: true }).filter((name) => name !== "web lint"),
  );
});
