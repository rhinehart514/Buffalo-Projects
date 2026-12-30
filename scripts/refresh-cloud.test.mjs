import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const read = (path) => readFileSync(root(path), "utf8");

test("the refresh image runs the repo's Node", () => {
  const version = read(".nvmrc").trim();
  assert.match(
    read("deploy/refresh/Dockerfile"),
    new RegExp(`^FROM node:${version.replaceAll(".", "\\.")}-`, "m"),
    "set the FROM line in deploy/refresh/Dockerfile to the version in .nvmrc",
  );
});

test("only REFRESH_MODE=live leaves shadow mode", () => {
  assert.match(
    read("scripts/refresh-cloud.sh"),
    /local mode=\(--shadow\)\n\s+\[\[ "\$\{REFRESH_MODE:-\}" == live \]\] && mode=\(\)/,
  );
});

test("shadow mode is for the server, and runners are named", () => {
  for (const args of [["--runner=mac", "--shadow"], ["--runner=sandbox"]]) {
    const { status } = spawnSync("bash", [root("scripts/refresh-data.sh"), ...args], {
      encoding: "utf8",
    });
    assert.equal(status, 2, args.join(" "));
  }
});

test("shadow mode reaches nothing that publishes or mails the public", () => {
  const script = read("scripts/refresh-data.sh");
  const shadow = script.slice(
    script.indexOf("\nshadow_refresh() {"),
    script.indexOf("\n# Asked right before anything is published"),
  );
  assert.ok(shadow.length > 100);
  assert.doesNotMatch(
    shadow,
    /publish_|commit_snapshots|snapshots publish|send_digests|search:notify|deploy_snapshot|git push|run_bookkeeping|gh issue/,
  );
});

test("the server job has the memory the jobs refresh may use", () => {
  const limitMb = Number(
    /--max-old-space-size=(\d+)/.exec(
      JSON.parse(read("apps/web/package.json")).scripts["jobs:refresh"],
    )?.[1],
  );
  const job = /gcloud run jobs create daily-refresh[\s\S]*?\n\n/.exec(
    read("docs/operations.md"),
  )?.[0];
  const cpu = Number(/--cpu=(\d+)/.exec(job)?.[1]);
  const memoryGib = Number(/--memory=(\d+)Gi/.exec(job)?.[1]);
  assert.ok(limitMb > 0 && cpu > 0 && memoryGib > 0);
  // A Cloud Run job's disk is memory too, so the limit can't be all of it.
  assert.ok(
    memoryGib * 1024 >= limitMb + 4096,
    `jobs:refresh may use ${limitMb} MB: raise --memory in docs/operations.md#server-refresh, or lower the limit`,
  );
  assert.ok(memoryGib <= 8 || cpu >= 4, "Cloud Run needs 4 vCPU above 8 GiB");
});
