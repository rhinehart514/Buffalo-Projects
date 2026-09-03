import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, test } from "node:test";

const repositoryRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const oxlintPath = join(repositoryRoot, "node_modules", ".bin", "oxlint");
const configPath = join(repositoryRoot, ".oxlintrc.json");
const fixtureDirectories = [];

afterEach(async () => {
  await Promise.all(
    fixtureDirectories
      .splice(0)
      .map((path) => rm(path, { force: true, recursive: true })),
  );
});

async function unsafeDictionaryDiagnostics(source) {
  const fixtureDirectory = await mkdtemp(
    join(tmpdir(), "buffalo-unsafe-dictionary-rule-"),
  );
  fixtureDirectories.push(fixtureDirectory);
  const fixturePath = join(fixtureDirectory, "fixture.ts");
  await writeFile(fixturePath, source);

  const result = spawnSync(
    oxlintPath,
    ["--config", configPath, "--format", "json", fixturePath],
    { cwd: repositoryRoot, encoding: "utf8" },
  );
  assert.equal(result.error, undefined, result.error?.message);
  assert.ok(result.stdout, result.stderr || "Oxlint produced no report");

  const report = JSON.parse(result.stdout);
  return report.diagnostics.filter(
    (diagnostic) =>
      diagnostic.code === "anti-slop(no-unsafe-dictionary-type)",
  );
}

test("allows dictionary assertions and type predicates used while parsing", async () => {
  const diagnostics = await unsafeDictionaryDiagnostics(`
declare const payload: unknown;
const asserted = payload as Record<string, unknown>;
const angleBracketAsserted = <Record<string, any>>payload;
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
void asserted;
void angleBracketAsserted;
void isRecord;
`);

  assert.equal(diagnostics.length, 0);
});

test("continues to reject unsafe declared dictionary contracts", async () => {
  const diagnostics = await unsafeDictionaryDiagnostics(`
type Payload = Record<string, unknown>;
interface Container {
  readonly values: Readonly<Record<string, unknown>>;
  readonly indexed: { [key: string]: unknown };
}
function transform(value: Record<string, any>): Record<number, unknown> {
  const local: Record<string, unknown> = value;
  return local;
}
void transform;
`);

  assert.equal(diagnostics.length, 6);
  assert.deepEqual(
    diagnostics.map((diagnostic) => diagnostic.labels[0].span.line),
    [2, 4, 5, 7, 7, 8],
  );
});
