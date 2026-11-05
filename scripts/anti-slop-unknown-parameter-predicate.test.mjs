import assert from "node:assert/strict";
import test from "node:test";
import { lintFixture } from "./oxlint-fixture.mjs";

function unknownParameterDiagnostics(source) {
  return lintFixture(source, {
    rule: "no-unknown-parameters",
    config: new URL("../.oxlintrc.json", import.meta.url).pathname,
  });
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
