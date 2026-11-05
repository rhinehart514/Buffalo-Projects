import assert from "node:assert/strict";
import test from "node:test";
import { lintFixture } from "./oxlint-fixture.mjs";

function unsafeDictionaryDiagnostics(source) {
  return lintFixture(source, {
    rule: "no-unsafe-dictionary-type",
    config: new URL("../.oxlintrc.json", import.meta.url).pathname,
  });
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
