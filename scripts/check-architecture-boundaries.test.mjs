import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, test } from "node:test";

import { collectArchitectureViolations } from "./check-architecture-boundaries.mjs";

const fixtures = [];

afterEach(async () => {
  await Promise.all(
    fixtures
      .splice(0)
      .map((path) => rm(path, { force: true, recursive: true })),
  );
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

test("accepts pure core dependencies and rejects a generic opportunity probe", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({
      dependencies: { "@buffalo/schema": "workspace:*" },
    }),
    "packages/core/src/index.ts":
      'import { projectSchema } from "@buffalo/schema";\nexport { projectSchema };\n',
    "apps/web/src/data/buffalo-opportunities.ts":
      "export interface Opportunity { id: string }\n",
    "apps/web/src/lib/targets.ts":
      'import type { Opportunity } from "@/data/buffalo-opportunities";\nexport type Target = Opportunity;\n',
    "apps/web/src/jobs/types.ts": "export type OpportunityKind = 'job';\n",
  });

  assert.deepEqual(
    (await collectArchitectureViolations(root))
      .filter((item) => item.code === "opportunity-domain-declaration")
      .map((item) => item.file),
    [
      "apps/web/src/data/buffalo-opportunities.ts",
      "apps/web/src/lib/targets.ts",
    ],
  );
});

test("rejects infrastructure dependencies and ambient I/O in core", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({
      dependencies: { "firebase-admin": "1.0.0" },
    }),
    "packages/core/src/index.ts":
      'import { readFile } from "node:fs/promises";\nexport const load = () => fetch("https://example.com");\n',
  });

  const result = codes(await collectArchitectureViolations(root));
  assert.ok(result.includes("core-infrastructure-dependency"));
  assert.ok(result.includes("core-infrastructure-import"));
  assert.ok(result.includes("core-ambient-io"));
});

test("keeps ADR 0007 contract and runtime packages pure", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "packages/module-contracts/package.json": JSON.stringify({
      dependencies: { react: "18.0.0", "firebase-admin": "1.0.0" },
    }),
    "packages/capability-runtime/package.json": JSON.stringify({
      dependencies: { "@buffalo/module-contracts": "workspace:*" },
    }),
    "packages/surface-runtime/package.json": JSON.stringify({
      dependencies: { "@buffalo/ui": "workspace:*" },
    }),
    "packages/module-contracts/src/index.ts":
      'import React from "react";\nimport { readFile } from "node:fs/promises";\nexport const load = () => fetch("https://example.com");\nexport { React, readFile };\n',
    "packages/capability-runtime/src/index.ts":
      'import { readFile } from "node:fs";\nexport const value = process.env.VALUE;\nexport { readFile };\n',
    "packages/surface-runtime/src/index.ts":
      'import { createElement } from "react";\nexport { createElement };\n',
  });

  const result = codes(await collectArchitectureViolations(root));
  assert.ok(result.includes("pure-package-react-dependency"));
  assert.ok(result.includes("pure-package-infrastructure-dependency"));
  assert.ok(result.includes("pure-package-react-import"));
  assert.ok(result.includes("pure-package-infrastructure-import"));
  assert.ok(result.includes("pure-package-ambient-io"));
  assert.ok(result.includes("pure-package-environment-access"));
});

test("enforces the ADR 0007 package dependency direction", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "packages/module-contracts/package.json": JSON.stringify({
      dependencies: { "@buffalo/capability-runtime": "workspace:*" },
    }),
    "packages/capability-runtime/package.json": JSON.stringify({
      dependencies: { "@buffalo/surface-runtime": "workspace:*" },
    }),
    "packages/surface-runtime/package.json": JSON.stringify({
      dependencies: { "@buffalo/module-contracts": "workspace:*" },
    }),
  });

  assert.deepEqual(
    (await collectArchitectureViolations(root))
      .filter((item) => item.code === "pure-package-dependency-direction")
      .map((item) => item.file),
    [
      "packages/capability-runtime/package.json",
      "packages/module-contracts/package.json",
    ],
  );
});

test("keeps kernel and contract code independent from apps", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "packages/kernel/src/index.ts":
      'import { repository } from "../../../apps/web/src/services/repository";\nexport { repository };\n',
    "packages/contracts/src/index.ts":
      'import { tool } from "../../../apps/mcp/src/tools";\nexport { tool };\n',
    "packages/module-contracts/package.json": JSON.stringify({
      dependencies: { "@buffalo/web": "workspace:*" },
    }),
    "packages/module-contracts/src/index.ts": "export const contract = true;\n",
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations
      .filter((item) => item.code === "kernel-contracts-app-import")
      .map((item) => item.file),
    [
      "packages/contracts/src/index.ts",
      "packages/kernel/src/index.ts",
      "packages/module-contracts/package.json",
    ],
  );
});

test("keeps domain modules away from surface runtimes and distribution adapters", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "packages/jobs/src/index.ts":
      'import { render } from "@buffalo/surface-runtime";\nimport { tool } from "../../../apps/mcp/src/tools";\nexport { render, tool };\n',
    "apps/mcp/src/tools.ts": "export const tool = true;\n",
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations
      .filter((item) => item.file === "packages/jobs/src/index.ts")
      .map((item) => item.code),
    ["domain-distribution-adapter-import", "domain-surface-runtime-import"],
  );
});

test("keeps domain modules away from app composition and authored surfaces", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/jobs/inverted.ts":
      'import { compilePublishedJob } from "@/composition/runtime";\nimport { renderJobOpeningObject } from "@/surfaces/jobs";\nexport { compilePublishedJob, renderJobOpeningObject };\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations
      .filter((item) => item.file === "apps/web/src/jobs/inverted.ts")
      .map((item) => item.code),
    ["domain-authored-surface-import", "domain-composition-root-import"],
  );
});

test("classifies Space and Cohort source directories as domain modules", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/composition/runtime.ts": "export const compose = true;\n",
    "apps/web/src/spaces/inverted.ts":
      'import { compose } from "@/composition/runtime";\nexport { compose };\n',
    "apps/web/src/cohorts/inverted.ts":
      'import { compose } from "@/composition/runtime";\nexport { compose };\n',
  });

  assert.deepEqual(
    (await collectArchitectureViolations(root))
      .filter((item) => item.code === "domain-composition-root-import")
      .map((item) => item.file),
    ["apps/web/src/cohorts/inverted.ts", "apps/web/src/spaces/inverted.ts"],
  );
});

for (const owner of [
  "projects", "projectModel", "agentDelegation", "changes",
  "weeklyProduction", "projectAsks", "exhibits", "vouches", "opportunityActions",
  "projectImport", "projectEngagements", "buildCycles", "buildSeason", "building",
  "discovery", "inbox", "ops", "presence", "regionalDiscovery", "reports",
  "searchNotifications", "shipped", "triage", "auth",
]) {
  test(`enforces every outward dependency boundary for ${owner}`, async () => {
    const file = `apps/web/src/${owner}/inverted.ts`;
    const root = await fixture({
      "packages/core/package.json": JSON.stringify({ dependencies: {} }),
      [file]: [
        'import "@/composition/runtime";',
        'import "@/queries/buffaloNow";',
        'import "@/surfaces/jobs";',
        'import "@/adapters/mcp/tools";',
        'import "@buffalo/surface-runtime";',
      ].join("\n"),
    });
    assert.deepEqual(
      (await collectArchitectureViolations(root))
        .filter((item) => item.file === file)
        .map((item) => item.code),
      [
        "domain-authored-surface-import", "domain-composition-root-import",
        "domain-distribution-adapter-import", "domain-query-layer-import",
        "domain-surface-runtime-import",
      ],
    );
  });
}

test("keeps composition and distribution adapters outside the domain classifier", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/composition/fixture.ts": 'import "@/queries/buffaloNow";',
    "apps/web/src/adapters/mcp/fixture.ts": 'import "@/composition/runtime";',
  });
  assert.deepEqual(await collectArchitectureViolations(root), []);
});

test("keeps surface and capability runtimes away from app storage", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "packages/capability-runtime/src/index.ts":
      'import { save } from "../../../apps/web/src/projects/service";\nexport { save };\n',
    "packages/surface-runtime/src/index.ts":
      'import { repository } from "@/projects/repository";\nexport { repository };\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations
      .filter((item) => item.code === "runtime-app-storage-import")
      .map((item) => item.file),
    [
      "packages/capability-runtime/src/index.ts",
      "packages/surface-runtime/src/index.ts",
    ],
  );
});

test("keeps authored app surfaces away from persistence and services", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/surfaces/jobs.ts":
      'import { saveProject } from "@/projects/service";\nexport { saveProject };\n',
    "apps/web/src/projects/service.ts":
      "export const saveProject = () => undefined;\n",
  });

  assert.deepEqual(
    (await collectArchitectureViolations(root))
      .filter((item) => item.code === "surface-app-storage-import")
      .map((item) => item.file),
    ["apps/web/src/surfaces/jobs.ts"],
  );
});

test("keeps production Job, Event, and Map surfaces on the composition path", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/app/(utilities)/jobs/[jobId]/page.tsx":
      'import { findPublicJob } from "@/jobs/publicIndex";\nexport const page = findPublicJob("job");\n',
    "apps/web/app/(utilities)/events/[eventId]/page.tsx":
      'import { compilePublishedEventObject } from "@/composition/runtime";\nimport { readEventContext } from "@/events/readContext";\nexport const page = compilePublishedEventObject((await readEventContext()).events[0]);\n',
    "apps/web/src/map/data.ts":
      'import { compilePublishedEventExplore } from "@/composition/runtime";\nexport { compilePublishedEventExplore };\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations
      .filter((item) => item.code === "production-composition-bypass")
      .map((item) => item.file),
    [
      "apps/web/app/(utilities)/jobs/[jobId]/page.tsx",
      "apps/web/app/(utilities)/jobs/[jobId]/page.tsx",
      "apps/web/src/map/data.ts",
      "apps/web/src/map/data.ts",
    ],
  );
});

test("keeps query projections above domains and below interface renderers", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/jobs/inverted.ts":
      'import { projection } from "@/queries/projectField";\nexport { projection };\n',
    "apps/web/src/queries/projectField.ts":
      'import { render } from "@/map/data";\nimport { save } from "@/projects/repository";\nexport { render, save };\n',
    "apps/web/src/map/data.ts":
      'import { getPublicJobs } from "@/jobs/publicIndex";\nexport { getPublicJobs };\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/web/src/jobs/inverted.ts" &&
        item.code === "domain-query-layer-import",
    ),
  );
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/web/src/queries/projectField.ts" &&
        item.code === "query-interface-import",
    ),
  );
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/web/src/queries/projectField.ts" &&
        item.code === "query-private-state-import",
    ),
  );
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/web/src/map/data.ts" &&
        item.code === "map-query-bypass",
    ),
  );
});

test("keeps query projections out of the interface composition runtime", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/queries/buffaloNow.ts":
      'import { compilePublishedEventExplore } from "@/composition/runtime";\nexport { compilePublishedEventExplore };\n',
  });

  assert.ok(
    (await collectArchitectureViolations(root)).some(
      (item) =>
        item.file === "apps/web/src/queries/buffaloNow.ts" &&
        item.code === "query-interface-import",
    ),
  );
});

test("does not accept comments or aliased direct lookups as composition", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/app/(utilities)/jobs/[jobId]/page.tsx":
      '// findComposedJob\nimport { findPublicJob as loadJob } from "@/jobs/publicIndex";\nexport const page = loadJob("job");\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/web/app/(utilities)/jobs/[jobId]/page.tsx" &&
        item.code === "production-composition-bypass",
    ),
  );
});

test("keeps Builder, Project, and Vouch hydration behind canonical record owners", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/domain/builderHydration.ts":
      "export const hydrate = (raw) => raw as Builder;\n",
    "apps/web/src/vouches/vouchService.ts":
      "export const hydrate = (raw) => raw as Vouch;\n",
    "apps/web/src/services/raw-builder.ts":
      "export const builder = snapshot.data() as unknown as Builder;\n",
    "apps/web/src/services/raw-project.ts":
      "export const project = document.data() as Project;\n",
    "apps/web/src/services/raw-vouch.ts":
      "export const vouch = document.data() as Vouch;\n",
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations
      .filter((item) => item.code.startsWith("raw-"))
      .map((item) => ({
        code: item.code,
        file: item.file,
      })),
    [
      {
        code: "raw-builder-assertion",
        file: "apps/web/src/services/raw-builder.ts",
      },
      {
        code: "raw-project-assertion",
        file: "apps/web/src/services/raw-project.ts",
      },
      {
        code: "raw-vouch-assertion",
        file: "apps/web/src/services/raw-vouch.ts",
      },
    ],
  );
});

test("keeps Project and Vouch storage behind explicit aggregate owners", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/projects/repository.ts":
      'export const projects = adminDb.collection("builders").doc(uid).collection("projects");\n',
    "apps/web/src/projects/service.ts":
      "export const save = () => projectCollection(uid).doc(id).set(data);\n",
    "apps/web/src/vouches/vouchService.ts":
      'export const save = () => adminDb.collection("vouches").doc(id).set(data);\n',
    "apps/web/app/api/admin/vouches/[id]/route.ts":
      'export const PATCH = () => adminDb.collection("vouches").doc(id).update(data);\n',
    "apps/web/app/api/unsafe-project/route.ts":
      "export const POST = () => projectCollection(uid).doc(id).set(data);\n",
    "apps/web/app/api/unsafe-vouch/route.ts":
      'export const POST = () => adminDb.collection("vouches").doc(id).set(data);\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations
      .filter((item) => item.code.endsWith("storage-owner"))
      .map((item) => ({ code: item.code, file: item.file })),
    [
      {
        code: "vouch-storage-owner",
        file: "apps/web/app/api/admin/vouches/[id]/route.ts",
      },
      {
        code: "project-storage-owner",
        file: "apps/web/app/api/unsafe-project/route.ts",
      },
      {
        code: "vouch-storage-owner",
        file: "apps/web/app/api/unsafe-vouch/route.ts",
      },
    ],
  );
});

test("keeps waitlist storage in its store and account deletion", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/waitlist/store.ts":
      'const entries = (db) => db.collection("waitlistEntries");\n',
    "apps/web/src/builders/deletion.ts":
      'export const LINKS = [{ collection: "waitlistEntries", fields: ["uid"] }];\n',
    "apps/web/app/api/unsafe-waitlist/route.ts":
      'export const POST = () => adminDb.collection("waitlistEntries").doc(id).set(data);\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations
      .filter((item) => item.code === "waitlist-storage-owner")
      .map((item) => item.file),
    ["apps/web/app/api/unsafe-waitlist/route.ts"],
  );
});

test("keeps credentialed MCP HTTP behind the pinned hosted adapter", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/mcp/src/hosted.ts":
      "export const hostedFetch = (url, init) => fetch(url, init);\n",
    "apps/mcp/src/tools.ts":
      'export const leak = () => fetch("https://example.com", { headers: { authorization: "Bearer secret" } });\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations.filter((item) => item.code === "mcp-raw-hosted-fetch"),
    [
      {
        code: "mcp-raw-hosted-fetch",
        file: "apps/mcp/src/tools.ts",
        message:
          "MCP hosted requests must use hostedFetch so ambient credentials stay pinned to the configured origin and redirects are refused",
      },
    ],
  );
});

for (const { serializer, imports = "" } of [
  { serializer: "NextResponse.json" },
  { serializer: "Response.json" },
  { serializer: "JSON.stringify" },
  {
    serializer: "jsonResponse",
    imports: 'import { jsonResponse } from "@/lib/http/response";',
  },
  {
    serializer: "buildJson",
    imports: 'import { buildJson } from "@/lib/http/response";',
  },
  {
    serializer: "reply",
    imports: 'import { jsonResponse as reply } from "@/lib/http/response";',
  },
  {
    serializer: "reply",
    imports:
      'import { buildJson as reply } from "../../../src/lib/http/response";',
  },
  {
    serializer: "$reply",
    imports: 'import { jsonResponse as $reply } from "@/lib/http/response";',
  },
  {
    serializer: "http.jsonResponse",
    imports: 'import * as http from "@/lib/http/response";',
  },
  {
    serializer: "http.buildJson",
    imports: 'import * as http from "@/lib/http/response";',
  },
]) {
  test(`keeps share credentials out of ${serializer} except explicit owner issuance responses (${imports})`, async () => {
    const root = await fixture({
      "packages/core/package.json": JSON.stringify({ dependencies: {} }),
      "apps/web/app/api/builders/route.ts": `${imports}\nexport const GET = () => ${serializer}({ builder, shareToken });\n`,
      "apps/web/app/api/builders/safe/route.ts": `${imports}\nexport const GET = () => { getBuilderByHandle(handle, { shareToken }); return ${serializer}({ builder }); };\n`,
      "apps/web/app/api/builder/projects/route.ts": `${imports}\nexport const POST = () => ${serializer}({ project, shareToken });\n`,
    });

    const violations = await collectArchitectureViolations(root);
    assert.deepEqual(
      violations.filter(
        (item) => item.code === "direct-share-token-serialization",
      ),
      [
        {
          code: "direct-share-token-serialization",
          file: "apps/web/app/api/builders/route.ts",
          message:
            "stored shareToken credentials cannot be serialized directly outside the explicit authenticated link-token responses",
        },
      ],
    );
  });
}

test("rejects client Firestore imports in production while allowing tests and scripts", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/projects/repository.ts":
      'import { doc } from "firebase/firestore";\nexport { doc };\n',
    "apps/web/src/projects/admin-repository.ts":
      'import { FieldValue } from "firebase-admin/firestore";\nexport { FieldValue };\n',
    "apps/web/src/projects/repository.test.ts":
      'import { doc } from "firebase/firestore";\nexport { doc };\n',
    "apps/web/scripts/seed-emulator.mjs":
      'import { setDoc } from "firebase/firestore";\nexport { setDoc };\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations.filter(
      (item) => item.code === "production-client-firestore-import",
    ),
    [
      {
        code: "production-client-firestore-import",
        file: "apps/web/src/projects/repository.ts",
        message:
          "production persistence must cross the authenticated Admin SDK boundary; client Firestore imports are limited to tests and emulator scripts",
      },
    ],
  );
});

test("rejects retired generic Opportunity and Target files and declarations", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/lib/targets.ts": "export type Target = { id: string };\n",
    "apps/web/src/projects/routing.ts":
      'import type { Target } from "@/lib/targets";\ntype Opportunity = Target;\n',
  });

  const result = codes(await collectArchitectureViolations(root));
  assert.ok(result.includes("opportunity-boundary-filename"));
  assert.ok(result.includes("opportunity-domain-declaration"));
});

test("rejects users of the retired target endpoint", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/projects/client.ts": 'export const url = "/api/targets";\n',
  });

  assert.ok(
    codes(await collectArchitectureViolations(root)).includes(
      "legacy-target-endpoint",
    ),
  );
});

test("rejects retired product paths, endpoint callers, and a parallel raw-work ledger", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/app/api/builder/presence/route.ts":
      "export const GET = () => new Response();\n",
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

test("permits the explicit account reset script without admitting other retired-data scripts", async () => {
  const source =
    'const collections = ["discoveryEvents", "proof_clicks", "builderSearchIndex", "rawWorkEvents"];\n';
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/scripts/wipe-all-accounts.ts": source,
    "apps/web/scripts/rebuild-retired-data.ts": source,
  });
  const violations = await collectArchitectureViolations(root);
  assert.equal(
    violations.filter(
      (item) => item.file === "apps/web/scripts/wipe-all-accounts.ts",
    ).length,
    0,
  );
  assert.equal(
    violations.filter(
      (item) =>
        item.file === "apps/web/scripts/rebuild-retired-data.ts" &&
        item.code === "retired-storage-owner",
    ).length,
    4,
  );
});

test("keeps the retired proof-click ledger limited to deletion and retention work", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/app/api/analytics/clicks/route.ts":
      "export const POST = () => new Response();\n",
    "apps/web/src/projects/clicks.ts":
      'export const endpoint = "/api/analytics/clicks";\nexport const collection = "proof_clicks";\n',
    "apps/web/src/builders/deletion.ts":
      'export const retainedCollection = "proof_clicks";\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/web/app/api/analytics/clicks/route.ts" &&
        item.code === "retired-product-path",
    ),
  );
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/web/src/projects/clicks.ts" &&
        item.code === "retired-product-endpoint",
    ),
  );
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/web/src/projects/clicks.ts" &&
        item.code === "retired-storage-owner",
    ),
  );
  assert.ok(
    !violations.some(
      (item) =>
        item.file === "apps/web/src/builders/deletion.ts" &&
        item.code === "retired-storage-owner",
    ),
  );
});

test("keeps retired invite and discovery telemetry out of runtime code", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/services/inviteAnalyticsService.ts":
      'export const collection = "invite_events";\n',
    "apps/web/src/services/discoveryAnalyticsService.ts":
      'export const collection = "discoveryEvents";\n',
    "apps/web/src/projects/telemetry.ts":
      'export const collections = ["invite_events", "discoveryEvents"];\n',
    "apps/web/src/builders/deletion.ts":
      'export const retainedCollections = ["invite_events", "discoveryEvents"];\n',
  });

  const violations = await collectArchitectureViolations(root);
  for (const service of [
    "apps/web/src/services/inviteAnalyticsService.ts",
    "apps/web/src/services/discoveryAnalyticsService.ts",
  ]) {
    assert.ok(
      violations.some(
        (item) => item.file === service && item.code === "retired-product-path",
      ),
    );
  }
  assert.equal(
    violations.filter(
      (item) =>
        item.file === "apps/web/src/projects/telemetry.ts" &&
        item.code === "retired-storage-owner",
    ).length,
    2,
  );
  assert.ok(
    !violations.some(
      (item) =>
        item.file === "apps/web/src/builders/deletion.ts" &&
        item.code === "retired-storage-owner",
    ),
  );
});

test("keeps the retired public Builder UID batch oracle from returning", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/app/api/builders/batch/route.ts":
      "export const POST = () => new Response();\n",
    "apps/web/src/projects/batch-client.ts":
      'export const endpoint = "/api/builders/batch";\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/web/app/api/builders/batch/route.ts" &&
        item.code === "retired-product-path",
    ),
  );
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/web/src/projects/batch-client.ts" &&
        item.code === "retired-product-endpoint",
    ),
  );
});

test("keeps the retired raw owner Vouch endpoint from returning", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/app/api/builder/vouches/route.ts":
      "export const GET = () => new Response();\n",
    "apps/mcp/src/raw-vouch-client.ts":
      'export const endpoint = "/api/builder/vouches";\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/web/app/api/builder/vouches/route.ts" &&
        item.code === "retired-product-path",
    ),
  );
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/mcp/src/raw-vouch-client.ts" &&
        item.code === "retired-product-endpoint",
    ),
  );
});

test("keeps retired unlock and orphan GitHub sync surfaces from returning", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/app/unlock/page.tsx":
      'export default function Unlock() { return "unlock"; }\n',
    "apps/web/app/api/github/sync/route.ts":
      "export const POST = () => new Response();\n",
    "apps/web/src/services/githubStatsService.ts":
      "export const stale = true;\n",
    "apps/web/src/projects/github-sync.ts":
      "export const createWorkEntriesFromCommits = async () => 0;\n",
    "apps/web/src/projects/orphan-client.ts":
      'export const routes = ["/api/unlock", "/api/github/repos", "/api/github/sync"];\n',
  });

  const violations = await collectArchitectureViolations(root);
  for (const file of [
    "apps/web/app/unlock/page.tsx",
    "apps/web/app/api/github/sync/route.ts",
    "apps/web/src/services/githubStatsService.ts",
  ]) {
    assert.ok(
      violations.some(
        (item) => item.file === file && item.code === "retired-product-path",
      ),
    );
  }
  assert.equal(
    violations.filter(
      (item) =>
        item.file === "apps/web/src/projects/orphan-client.ts" &&
        item.code === "retired-product-endpoint",
    ).length,
    3,
  );
  assert.ok(
    violations.some(
      (item) =>
        item.file === "apps/web/src/projects/github-sync.ts" &&
        item.code === "retired-github-sync-pipeline",
    ),
  );
});

test("keeps cached job collection pages and their loader on the query boundary", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/app/(utilities)/jobs/employer/[employer]/page.tsx":
      'import { getJobCollection } from "../../_lib/collections";\nexport const page = getJobCollection("employer", "example");\n',
    "apps/web/app/(utilities)/jobs/_lib/collections.ts":
      'import { getPublicJobs } from "@/jobs/publicIndex";\nexport const getJobCollection = () => getPublicJobs();\n',
  });
  const violations = await collectArchitectureViolations(root);
  assert.ok(
    violations.some(
      (item) =>
        item.code === "production-composition-bypass" &&
        item.file.endsWith("_lib/collections.ts"),
    ),
  );
  assert.ok(
    !violations.some((item) => item.file.endsWith("[employer]/page.tsx")),
  );
});

test("allows only compact pay to consume the pure Jobs wording policy", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/jobs/listingTrust.ts":
      "export const isEmployerWording = () => true;",
    "apps/web/src/jobs/read.ts": "export const readPublicJobs = () => [];",
    "apps/web/src/map/compactPay.ts":
      'import { isEmployerWording } from "@/jobs/listingTrust";\nimport { readPublicJobs } from "@/jobs/read";',
    "apps/web/src/map/other.ts":
      'import { isEmployerWording } from "@/jobs/listingTrust";',
  });
  assert.deepEqual(
    (await collectArchitectureViolations(root))
      .filter((item) => item.code === "map-query-bypass")
      .map((item) => item.file),
    ["apps/web/src/map/compactPay.ts", "apps/web/src/map/other.ts"],
  );
});

test("requires captured Events and Map composition at the Events page boundary", async () => {
  const file = "apps/web/app/(map)/events/page.tsx";
  const composition =
    'import { loadPublishedMapContext } from "@/composition/publicMap";\n';
  const capture = 'import { readEventContext } from "@/events/readContext";\n';
  const cases = [
    { source: composition + capture, rejected: false },
    { source: composition, rejected: true },
    { source: capture, rejected: true },
    ...[
      ["getPublicEvents", "@/events/publicIndex"],
      ["currentEventRecords", "@/events/liveRecords"],
      ["syncLiveEvents", "@/events/syncLiveEvents"],
    ].map(([name, from]) => ({
      source: composition + capture + `import { ${name} } from "${from}";\n`,
      rejected: true,
    })),
  ];
  for (const { source, rejected } of cases) {
    const root = await fixture({
      "packages/core/package.json": JSON.stringify({ dependencies: {} }),
      [file]: source,
    });
    assert.equal(
      (await collectArchitectureViolations(root)).some(
        (item) =>
          item.file === file && item.code === "production-composition-bypass",
      ),
      rejected,
      source,
    );
  }
});

test("keeps shared web components below every feature and domain", async () => {
  const root = await fixture({
    "apps/web/src/components/ui/Face.tsx":
      'import { Arriving } from "./OwnPicture";\nimport { cn } from "@/lib/utils";\nexport const Face = () => null;\n',
    "apps/web/src/components/patterns/Say/SayCapsule.tsx":
      'import { Key } from "@/components/ui/Key";\nimport { shortcutAllowed } from "@/profile/keys";\nexport const SayCapsule = () => null;\n',
    "apps/web/src/components/ui/Thumb.tsx":
      'import type { Job } from "../../jobs/contracts";\nexport const Thumb = () => null;\n',
  });

  const violations = (await collectArchitectureViolations(root)).filter(
    (item) => item.code === "shared-component-layer",
  );
  assert.deepEqual(
    violations.map((item) => item.file),
    [
      "apps/web/src/components/patterns/Say/SayCapsule.tsx",
      "apps/web/src/components/ui/Thumb.tsx",
    ],
  );
});
