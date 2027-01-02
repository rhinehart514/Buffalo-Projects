import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { KEPT_TO_REACH, keyReaderErrors, personWideErrors, personWideHandlers, sourceFiles } from "./person-wide-routes.mjs";

const handler = (method, body) => `export function ${method}(request: Request) {\n  return ${body};\n}\n`;
const open = handler("GET", "recordRoute(request, async (grant) => buildJson(await everything(grant.principalId)))");

test("a new person-wide route that skips the rule fails, and the error says what to use", () => {
  const [error, ...rest] = personWideErrors([{ route: "diary", text: open }], {});
  assert.deepEqual(rest, []);
  assert.match(error, /GET diary .*personRoute/u);
});

test("personRoute, a signed-in person only, a route of one project and a vouched one pass", () => {
  const text = [
    handler("GET", "personRoute(request, async (grant) => buildJson({}))"),
    handler("PUT", "recordRoute(request, async (grant) => buildJson({}), { personOnly: true })"),
  ].join("");
  assert.deepEqual(personWideErrors([{ route: "diary", text }], {}), []);
  assert.deepEqual(personWideErrors([{ route: "projects/[projectId]/diary", text: open }], {}), []);
  assert.deepEqual(personWideErrors([{ route: "diary", text: open }], { "GET diary": "why" }), []);
});

test("each handler is judged on its own, comments don't count, and a helper doesn't hide one", () => {
  const mixed = `${handler("GET", "recordRoute(request, read) // personRoute(")}${handler("POST", "recordRoute(request, write, { personOnly: true })")}`;
  assert.deepEqual(personWideHandlers("diary", mixed), ["GET diary"]);
  const helper = `const who = (request) => authenticateRecord(request);\n${handler("GET", "answer(who(request))")}`;
  assert.deepEqual(personWideHandlers("diary", helper), ["GET diary"]);
});

test("a helper, a helper of a helper, an export list, an alias and another file hide nothing", () => {
  const take = "recordRoute(request, async (grant) => buildJson(grant))";
  for (const text of [
    `function answer(request) {\n  return ${take};\n}\n${handler("GET", "answer(request)")}`,
    `const inner = (request) => ${take};\nconst outer = (request) => inner(request);\nexport const GET = outer;\n`,
    `const GET = (request) => ${take};\nexport { GET };\n`,
    `async function read(request) {\n  return ${take};\n}\nexport { read as GET };\n`,
    `import { recordRoute as open } from "@/projectRecord/http";\nexport const GET = (request) => open(request, read);\n`,
    `import { recordRoute } from "@/projectRecord/http";\nconst open = recordRoute;\nexport const GET = (request) => open(request, read);\n`,
    `export { GET } from "./elsewhere";\n`,
  ]) {
    assert.deepEqual(personWideHandlers("diary", text), ["GET diary"], text);
  }
  const safe = `function answer(request) {\n  return recordRoute(request, read, { personOnly: true });\n}\n${handler("GET", "answer(request)")}`;
  assert.deepEqual(personWideHandlers("diary", safe), []);
});

test("a helper outside the routes that takes a key fails, unless it says why it is safe", () => {
  const files = [{ path: "diary/answer.ts", text: "export const answer = (request) => recordRoute(request, read);" }];
  assert.match(keyReaderErrors(files, {})[0], /diary\/answer\.ts/u);
  assert.deepEqual(keyReaderErrors(files, { "diary/answer.ts": "why" }), []);
});

test("a helper beside its route is read too", () => {
  const root = mkdtempSync(join(tmpdir(), "person-wide-"));
  try {
    const diary = join(root, "apps/web/app/api/diary");
    mkdirSync(diary, { recursive: true });
    writeFileSync(join(diary, "answer.ts"), "export const answer = (request) => recordRoute(request, read);");
    writeFileSync(join(diary, "route.ts"), 'import { answer } from "./answer";\nexport const GET = answer;');
    assert.match(keyReaderErrors(sourceFiles(root))[0], /app\/api\/diary\/answer\.ts/u);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("a line for a handler that is gone fails", () => {
  assert.deepEqual(personWideErrors([], { "GET gone": "why" }), [
    'scripts/person-wide-routes.mjs: remove "GET gone"; no such handler needs it',
  ]);
  assert.ok(Object.values(KEPT_TO_REACH).every((why) => why.length > 10));
});
