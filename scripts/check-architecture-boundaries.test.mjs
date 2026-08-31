import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, test } from "node:test";

import { collectArchitectureViolations } from "./check-architecture-boundaries.mjs";

const fixtures = [];

afterEach(async () => {
  await Promise.all(fixtures.splice(0).map((path) => rm(path, { force: true, recursive: true })));
});

async function fixture(files) {
  const root = await mkdtemp(join(tmpdir(), "buffalo-architecture-"));
  fixtures.push(root);
  for (const [path, contents] of Object.entries(files)) {
    const absolute = join(root, path);
    await mkdir(join(absolute, ".."), { recursive: true });
    await writeFile(absolute, contents);
  }
  return root;
}

function codes(violations) {
  return violations.map((item) => item.code);
}

test("accepts pure core dependencies and dependencies contained inside the opportunity probe", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({
      dependencies: { "@buffalo/schema": "workspace:*" },
    }),
    "packages/core/src/index.ts": 'import { projectSchema } from "@buffalo/schema";\nexport { projectSchema };\n',
    "apps/web/src/data/buffalo-opportunities.ts": "export interface Opportunity { id: string }\n",
    "apps/web/src/lib/targets.ts": 'import type { Opportunity } from "@/data/buffalo-opportunities";\nexport type Target = Opportunity;\n',
    "apps/web/src/jobs/types.ts": "export type OpportunityKind = 'job';\n",
  });

  assert.deepEqual(await collectArchitectureViolations(root), []);
});

test("rejects infrastructure dependencies and ambient I/O in core", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({
      dependencies: { "firebase-admin": "1.0.0" },
    }),
    "packages/core/src/index.ts": 'import { readFile } from "node:fs/promises";\nexport const load = () => fetch("https://example.com");\n',
  });

  const result = codes(await collectArchitectureViolations(root));
  assert.ok(result.includes("core-infrastructure-dependency"));
  assert.ok(result.includes("core-infrastructure-import"));
  assert.ok(result.includes("core-ambient-io"));
});

test("rejects imports and generic domain declarations outside the opportunity boundary", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/lib/targets.ts": "export type Target = { id: string };\n",
    "apps/web/src/projects/routing.ts": 'import type { Target } from "@/lib/targets";\ntype Opportunity = Target;\n',
  });

  const result = codes(await collectArchitectureViolations(root));
  assert.ok(result.includes("opportunity-boundary-import"));
  assert.ok(result.includes("opportunity-domain-declaration"));
});

test("rejects new users of the legacy target endpoint", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/projects/client.ts": 'export const url = "/api/targets";\n',
  });

  assert.ok(codes(await collectArchitectureViolations(root)).includes("legacy-target-endpoint"));
});

test("rejects retired product paths, endpoint callers, and a parallel raw-work ledger", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/app/api/builder/presence/route.ts": "export const GET = () => new Response();\n",
    "apps/web/src/projects/client.ts":
      'export const presenceUrl = "/api/builder/presence";\nexport type RawWorkEvent = { id: string };\n',
    "apps/web/src/projects/reindex.ts":
      'export const retiredCollection = "builderSearchIndex";\n',
  });

  const result = codes(await collectArchitectureViolations(root));
  assert.ok(result.includes("retired-product-path"));
  assert.ok(result.includes("retired-product-endpoint"));
  assert.ok(result.includes("retired-raw-work-event-domain"));
  assert.ok(result.includes("retired-storage-owner"));
});
