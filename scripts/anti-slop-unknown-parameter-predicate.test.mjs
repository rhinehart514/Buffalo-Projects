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

async function unknownParameterDiagnostics(source) {
  const fixtureDirectory = await mkdtemp(
    join(tmpdir(), "buffalo-unknown-parameter-predicate-"),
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
    (diagnostic) => diagnostic.code === "anti-slop(no-unknown-parameters)",
  );
}

test("allows unknown inputs owned by declared predicates", async () => {
  const diagnostics = await unknownParameterDiagnostics(`
function isString(value: unknown): value is string {
  return typeof value === "string";
}
function assertString(value: unknown): asserts value is string {
  if (typeof value !== "string") throw new Error("expected string");
}
const isNumber = (value: unknown): value is number => typeof value === "number";
type Guard = (value: unknown) => value is string;
interface Predicates {
  isBoolean(value: unknown): value is boolean;
}
void isString;
void assertString;
void isNumber;
void (null as unknown as Guard);
void (null as unknown as Predicates);
`);

  assert.equal(diagnostics.length, 0);
});

test("continues to reject unknown parameters on ordinary contracts", async () => {
  const diagnostics = await unknownParameterDiagnostics(`
function checksString(value: unknown): boolean {
  return typeof value === "string";
}
const acceptsUnknown = (input: unknown): void => void input;
type Callback = (payload: unknown) => string;
interface Consumer {
  consume(data: unknown): void;
}
void checksString;
void acceptsUnknown;
void (null as unknown as Callback);
void (null as unknown as Consumer);
`);

  assert.equal(diagnostics.length, 4);
  assert.deepEqual(
    diagnostics.map((diagnostic) => diagnostic.labels[0].span.line),
    [2, 5, 6, 8],
  );
});
