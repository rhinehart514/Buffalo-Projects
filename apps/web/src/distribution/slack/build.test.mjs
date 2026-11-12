import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import process from "node:process";
import { buildSlackService } from "./build.mjs";

test("the frozen service includes shared TS and starts without checkout dependencies", async () => {
  const directory = await mkdtemp(join(tmpdir(), "slack-build-")),
    output = join(directory, "bot.mjs");
  try {
    await buildSlackService(output);
    assert.equal(spawnSync(process.execPath, ["--check", output]).status, 0);
    const result = spawnSync(process.execPath, [output], {
      cwd: directory,
      env: {},
      encoding: "utf8",
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Event bot could not start/);
    assert.doesNotMatch(
      result.stderr,
      /ERR_MODULE_NOT_FOUND|Cannot find|SyntaxError/,
    );
    const imported = spawnSync(process.execPath, ["--input-type=module", "-"], {
      cwd: directory,
      env: {},
      input: `await import(${JSON.stringify(output)});`,
      encoding: "utf8",
    });
    assert.equal(imported.status, 0, imported.stderr);
    const bundle = await readFile(output, "utf8");
    assert.match(bundle, /Jev daily call cap reached/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
