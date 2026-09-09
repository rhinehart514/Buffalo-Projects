import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, test } from "node:test";
import { gunzipSync } from "node:zlib";

import { prepareCodexRuntime } from "./prepare-codex-runtime.mjs";

const fixtures = [];

async function archiveContents(result) {
  return gunzipSync(await readFile(result.archivePath)).toString("utf8");
}

afterEach(async () => {
  await Promise.all(
    fixtures
      .splice(0)
      .map((fixture) => rm(fixture, { force: true, recursive: true })),
  );
});

test("reuses an intact archive and invalidates it when the binary changes", async () => {
  const fixture = await mkdtemp(path.join(tmpdir(), "buffalo-codex-runtime-"));
  fixtures.push(fixture);
  const binaryPath = path.join(fixture, "codex");
  const outputDirectory = path.join(fixture, "runtime");
  const runtime = {
    binaryPath,
    codexPackage: { name: "@openai/codex", version: "test-version" },
    platformPackage: {
      name: "@openai/codex-linux-x64",
      version: "test-version",
    },
    platform: "linux",
    architecture: "x64",
    targetTriple: "x86_64-unknown-linux-musl",
    outputDirectory,
  };

  await writeFile(binaryPath, "codex-binary-v1");
  const first = await prepareCodexRuntime(runtime);
  assert.equal(first.reused, false);
  assert.equal(await archiveContents(first), "codex-binary-v1");
  const firstMetadata = await readFile(first.metadataPath, "utf8");

  const second = await prepareCodexRuntime(runtime);
  assert.equal(second.reused, true);
  assert.equal(await archiveContents(second), "codex-binary-v1");
  assert.equal(await readFile(second.metadataPath, "utf8"), firstMetadata);

  await writeFile(second.archivePath, "corrupt archive");
  const repaired = await prepareCodexRuntime(runtime);
  assert.equal(repaired.reused, false);
  assert.equal(await archiveContents(repaired), "codex-binary-v1");

  await rm(repaired.metadataPath);
  const missingMetadata = await prepareCodexRuntime(runtime);
  assert.equal(missingMetadata.reused, false);
  assert.equal(await archiveContents(missingMetadata), "codex-binary-v1");

  const invalidMetadata = JSON.parse(
    await readFile(missingMetadata.metadataPath, "utf8"),
  );
  invalidMetadata.schemaVersion = 0;
  await writeFile(
    missingMetadata.metadataPath,
    `${JSON.stringify(invalidMetadata)}\n`,
  );
  const invalidVersion = await prepareCodexRuntime(runtime);
  assert.equal(invalidVersion.reused, false);
  assert.equal(await archiveContents(invalidVersion), "codex-binary-v1");

  const platformVariant = await prepareCodexRuntime({
    ...runtime,
    architecture: "arm64",
    platform: "darwin",
    platformPackage: {
      name: "@openai/codex-darwin-arm64",
      version: "test-version",
    },
    targetTriple: "aarch64-apple-darwin",
  });
  assert.equal(platformVariant.reused, false);
  assert.equal(await archiveContents(platformVariant), "codex-binary-v1");

  await writeFile(binaryPath, "codex-binary-v2");
  const third = await prepareCodexRuntime(runtime);
  assert.equal(third.reused, false);
  assert.equal(await archiveContents(third), "codex-binary-v2");
  assert.notEqual(await readFile(third.metadataPath, "utf8"), firstMetadata);

  const fourth = await prepareCodexRuntime(runtime);
  assert.equal(fourth.reused, true);
  assert.equal(await archiveContents(fourth), "codex-binary-v2");
});
