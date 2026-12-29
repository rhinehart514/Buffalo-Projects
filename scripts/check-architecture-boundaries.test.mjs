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

test("keeps kernel and contract code independent from apps", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "packages/kernel/src/index.ts":
      'import { repository } from "../../../apps/web/src/services/repository";\nexport { repository };\n',
    "packages/contracts/src/index.ts":
      'import { tool } from "../../../apps/mcp/src/tools";\nexport { tool };\n',
    "packages/schema/package.json": JSON.stringify({
      dependencies: { "@buffalo/web": "workspace:*" },
    }),
    "packages/schema/src/index.ts": "export const contract = true;\n",
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations
      .filter((item) => item.code === "kernel-contracts-app-import")
      .map((item) => item.file),
    [
      "packages/contracts/src/index.ts",
      "packages/kernel/src/index.ts",
      "packages/schema/package.json",
    ],
  );
});

test("keeps domain modules away from distribution adapters", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "packages/jobs/src/index.ts":
      'import { tool } from "../../../apps/mcp/src/tools";\nexport { tool };\n',
    "apps/mcp/src/tools.ts": "export const tool = true;\n",
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations
      .filter((item) => item.file === "packages/jobs/src/index.ts")
      .map((item) => item.code),
    ["domain-distribution-adapter-import"],
  );
});

test("lets a folder import only from folders above it, never a route", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/jobs/inverted.ts": [
      'import { projection } from "@/queries/buffaloNow";',
      'import { view } from "@/surfaces/jobs";',
      'import { tool } from "../adapters/mcp/tools";',
      'import { page } from "../../app/(public)/page";',
      'import { day } from "@/time/buffaloDate";',
      'import { read } from "./read";',
    ].join("\n"),
    "apps/web/src/components/ui/Card.tsx":
      'import { Link } from "@/jobs/JobRow";',
    "apps/web/src/organizations/page.ts": 'import { read } from "@/jobs/read";',
    "apps/web/src/jobs/__tests__/read.test.ts":
      'import { profile } from "@/profile/owner";',
  });
  assert.deepEqual(
    (await collectArchitectureViolations(root))
      .filter((item) => item.code === "web-folder-order")
      .map((item) => item.file),
    [
      "apps/web/src/components/ui/Card.tsx",
      "apps/web/src/jobs/inverted.ts",
      "apps/web/src/jobs/inverted.ts",
      "apps/web/src/jobs/inverted.ts",
      "apps/web/src/jobs/inverted.ts",
    ],
  );
});

test("keeps composition and distribution adapters outside the domain classifier", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/composition/fixture.ts": 'import "@/queries/buffaloNow";',
    "apps/web/src/adapters/mcp/fixture.ts": 'import "@/composition/objects";',
  });
  assert.deepEqual(await collectArchitectureViolations(root), []);
});

test("keeps authored app surfaces away from persistence and services", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/surfaces/jobs.ts":
      'import { saveProject } from "@/services/projectService";\nexport { saveProject };\n',
    "apps/web/src/services/projectService.ts":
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
      'import { eventView } from "@/surfaces/events";\nimport { readEventContext } from "@/events/readContext";\nexport const page = eventView((await readEventContext()).events[0]);\n',
    "apps/web/src/search/data.ts":
      'import { getPublicJobs } from "@/jobs/publicIndex";\nexport { getPublicJobs };\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations
      .filter((item) => item.code === "production-composition-bypass")
      .map((item) => item.file),
    [
      "apps/web/app/(utilities)/jobs/[jobId]/page.tsx",
      "apps/web/app/(utilities)/jobs/[jobId]/page.tsx",
      "apps/web/src/search/data.ts",
      "apps/web/src/search/data.ts",
    ],
  );
});

test("keeps query projections off private state and the Map behind queries", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/queries/projectField.ts":
      'import { save } from "@/stores/repository";\nexport { save };\n',
    "apps/web/src/map/data.ts":
      'import { getPublicJobs } from "@/jobs/publicIndex";\nexport { getPublicJobs };\n',
  });

  const violations = await collectArchitectureViolations(root);
  assert.deepEqual(
    violations.map(({ file, code }) => ({ file, code })),
    [
      { file: "apps/web/src/map/data.ts", code: "map-query-bypass" },
      {
        file: "apps/web/src/queries/projectField.ts",
        code: "query-private-state-import",
      },
    ],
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
    "apps/web/src/account/deletion.ts":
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
    "apps/web/src/account/deletion.ts":
      'export const projects = adminDb.collection("builders").doc(uid).collection("projects");\nexport const save = () => adminDb.collection("vouches").doc(id).set(data);\n',
    "apps/web/src/projectRecord/oldStore.ts":
      "export const save = () => projectCollection(uid).doc(id).set(data);\n",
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
      {
        code: "project-storage-owner",
        file: "apps/web/src/projectRecord/oldStore.ts",
      },
    ],
  );
});

test("keeps retired waitlist storage to account deletion", async () => {
  const root = await fixture({
    "packages/core/package.json": JSON.stringify({ dependencies: {} }),
    "apps/web/src/account/deletion.ts":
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
      "apps/web/app/api/builder/me/privacy/route.ts": `${imports}\nexport const POST = () => ${serializer}({ project, shareToken });\n`,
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
    "apps/web/scripts/delete-legacy-accounts.ts": source,
    "apps/web/scripts/rebuild-retired-data.ts": source,
  });
  const violations = await collectArchitectureViolations(root);
  assert.equal(
    violations.filter(
      (item) => item.file === "apps/web/scripts/delete-legacy-accounts.ts",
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
    "apps/web/src/account/deletion.ts":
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
        item.file === "apps/web/src/account/deletion.ts" &&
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
    "apps/web/src/account/deletion.ts":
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
        item.file === "apps/web/src/account/deletion.ts" &&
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

test("requires captured Events and Map composition at the Events page boundary", async () => {
  const file = "apps/web/app/(map)/events/page.tsx";
  const composition =
    'import { loadPublishedMapContext } from "@/search/publicMapRead";\n';
  const capture = 'import { readEventContext } from "@/events/readContext";\n';
  const cases = [
    { source: composition + capture, rejected: false },
    { source: composition, rejected: true },
    { source: capture, rejected: true },
    ...[["syncLiveEvents", "@/events/syncLiveEvents"]].map(([name, from]) => ({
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

test("keeps Exchanges, Presence and Next steps on the project record's read doors", async () => {
  const root = await fixture({
    "apps/web/src/presence/store.ts":
      'import { readOwnedProjects } from "@/projectRecord/owned";\nimport { publicProject } from "../projectRecord/publicRead";\nexport { readOwnedProjects, publicProject };\n',
    "apps/web/src/next-steps/service.ts":
      'import { readProject } from "@/projectRecord/store";\nexport { readProject };\n',
    "apps/web/src/exchanges/ask.ts":
      'import { authorize } from "../projectRecord/core.ts";\nexport { authorize };\n',
    "apps/web/src/exchanges/ask.test.ts":
      'import { seed } from "@/projectRecord/store";\nexport { seed };\n',
  });

  assert.deepEqual(
    (await collectArchitectureViolations(root))
      .filter((item) => item.code === "project-record-read-door")
      .map((item) => item.file),
    ["apps/web/src/exchanges/ask.ts", "apps/web/src/next-steps/service.ts"],
  );
});

test("keeps every collection a record store names out of other files", async () => {
  const root = await fixture({
    "apps/web/src/projectRecord/collectionsStore.ts":
      'export const RECORD_COLLECTIONS = { projects: "projectRecords", joins: "recordJoins" };\n',
    "apps/web/src/projectRecord/sourceReadStore.ts":
      'const SOURCE_FACTS = "recordFacts";\n',
    "apps/web/app/api/joins/route.ts":
      'export const GET = () => adminDb.collection("recordJoins").get();\n',
    "apps/web/src/profile/facts.ts":
      'export const facts = () => adminDb.collection("recordFacts").get();\n',
    // Not a collection any store names.
    "apps/web/src/profile/tabs.ts": 'export const tab = "recordTab";\n',
    "apps/web/src/profile/facts.test.ts": 'seed("recordFacts");\n',
  });
  assert.deepEqual(
    (await collectArchitectureViolations(root))
      .filter((item) => item.code === "project-record-storage-owner")
      .map((item) => item.file),
    ["apps/web/app/api/joins/route.ts", "apps/web/src/profile/facts.ts"],
  );
});

test("keeps stored ask responses to account deletion", async () => {
  const root = await fixture({
    "apps/web/src/account/deletion.ts":
      'export const links = [{ collection: "projectExchanges" }];\n',
    "apps/web/src/exchanges/responses.ts":
      'export const collection = "projectExchanges";\n',
  });

  assert.deepEqual(
    (await collectArchitectureViolations(root))
      .filter((item) => item.code === "retired-storage-owner")
      .map((item) => item.file),
    ["apps/web/src/exchanges/responses.ts"],
  );
});

test("holds docs/architecture.md and the layer lists to the real apps/web/src folders", async () => {
  const root = await fixture({
    "docs/architecture.md": [
      "- **Jobs**: owns `jobs/`, `scripts/check.mjs`. Rules: Opt-outs in `mystery/x.ts`.",
      // The old table form no longer gives an owner.
      "| Old | `stale/` | none |",
      "",
      "Paths: `jobs/index.ts`, `jobs/{index,gone}.ts`, `jobs/ind*.ts`, `/api/jobs`, `app/mcp`.",
    ].join("\n"),
    "scripts/check.mjs": "",
    "apps/web/src/jobs/index.ts": "export const jobs = [];\n",
    "apps/web/src/mystery/x.ts": "export const x = 1;\n",
    "apps/web/src/stale/x.ts": "export const x = 1;\n",
  });

  const violations = await collectArchitectureViolations(root);
  const found = (code) =>
    violations
      .filter((item) => item.code === code)
      .map((item) => item.message.split(" ")[0]);
  assert.deepEqual(found("web-folder-layer"), [
    "apps/web/src/mystery/",
    "apps/web/src/stale/",
  ]);
  // mystery/ sits in Rules, not owns; stale/ is only in a table row. Neither
  // has an owner.
  assert.deepEqual(found("web-folder-undocumented"), [
    "apps/web/src/mystery/",
    "apps/web/src/stale/",
  ]);
  assert.ok(found("web-folder-dead-entry").includes("WEB_LAYERS"));
  assert.ok(
    !violations.some(
      (item) =>
        item.code === "web-folder-dead-entry" && / jobs,/u.test(item.message),
    ),
  );
  assert.deepEqual(found("architecture-doc-path-missing"), [
    "`jobs/{index,gone}.ts`",
    "`app/mcp`",
  ]);
});

test("skips the folder registry where there is no architecture doc", async () => {
  const root = await fixture({
    "apps/web/src/mystery/x.ts": "export const x = 1;\n",
  });
  assert.deepEqual(await collectArchitectureViolations(root), []);
});

test("keeps data files out of browser modules, however long the import chain", async () => {
  const root = await fixture({
    "apps/web/src/events/data.json": "[]",
    "apps/web/src/events/records.ts":
      'import data from "./data.json";\nexport const records = data;\n',
    "apps/web/src/events/feed.ts":
      'import { records } from "./records";\nexport const FEED_PATH = "/events/feed";\nexport type Feed = typeof records;\n',
    "apps/web/src/events/feedPaths.ts":
      'export const FEED_PATH = "/events/feed";\n',
    "apps/web/src/events/actions.ts":
      '"use server";\nimport { records } from "./records";\nexport const count = async () => records.length;\n',
    "apps/web/src/whatsNew/log.ts":
      'export { FEED_PATH } from "@/events/feed";\n',
    "apps/web/src/whatsNew/Ticker.tsx":
      '// The header.\n"use client";\nimport { FEED_PATH } from "./log";\nexport const Ticker = () => FEED_PATH;\n',
    "apps/web/src/whatsNew/Shell.tsx":
      '"use client";\nimport { Ticker } from "./Ticker";\nexport const Shell = Ticker;\n',
    "apps/web/src/whatsNew/Lazy.tsx":
      '"use client";\nexport const load = () => import("@/events/records");\n',
    // None of these sends the file to a browser.
    "apps/web/src/whatsNew/Page.tsx":
      'import { records } from "@/events/records";\nexport const Page = () => records.length;\n',
    "apps/web/src/whatsNew/Fine.tsx":
      '"use client";\nimport type { Feed } from "@/events/feed";\nimport {\n  type Feed as Same,\n} from "@/events/feed";\nimport { count } from "@/events/actions";\nimport { FEED_PATH } from "@/events/feedPaths";\nexport const Fine = (feed: Feed | Same) => [feed, count, FEED_PATH];\n',
  });

  const found = (await collectArchitectureViolations(root)).filter(
    (item) => item.code === "browser-data-import",
  );
  assert.deepEqual(
    found.map((item) => item.file),
    ["apps/web/src/whatsNew/Lazy.tsx", "apps/web/src/whatsNew/Ticker.tsx"],
  );
  assert.match(
    found[1].message,
    /Ticker\.tsx -> apps\/web\/src\/whatsNew\/log\.ts -> apps\/web\/src\/events\/feed\.ts -> apps\/web\/src\/events\/records\.ts -> apps\/web\/src\/events\/data\.json/u,
  );
});

test("a project's evidence is written only through the writer that leaves the mark", async () => {
  const store = "apps/web/src/projectRecord";
  const write = (body) =>
    `import { child, projectRef, RECORD_COLLECTIONS } from "./collectionsStore";\nexport async function change(db, tx, id, ids, data) {\n${body}\n}\n`;
  const around = {
    direct: "tx.set(child(db, id, RECORD_COLLECTIONS.events, data.id), data);",
    latest: "tx.set(child(db, id, RECORD_COLLECTIONS.latest, data.id), data);",
    onRef:
      "await child(db, id, RECORD_COLLECTIONS.sources, data.id).set(data, { merge: true });",
    named:
      "const ref = child(db, id, RECORD_COLLECTIONS.sources, data.id);\nconst snap = await tx.get(ref);\nif (snap.exists) tx.delete(ref);",
    constant:
      'const FACTS = "recordFacts";\nawait child(db, id, FACTS, data.id).set(data);',
    looped:
      "const refs = ids.map((one) => child(db, id, RECORD_COLLECTIONS.events, one));\nconst snaps = await tx.getAll(...refs);\nfor (const snap of snaps) tx.update(snap.ref, data);",
    callback:
      "const found = await projectRef(db, id).collection(RECORD_COLLECTIONS.events).where('kind', '==', 'note').get();\nfound.docs.forEach((doc) => { tx.delete(doc.ref); });",
    paired:
      "const [project, events] = await Promise.all([projectRef(db, id).get(), projectRef(db, id).collection(RECORD_COLLECTIONS.events).get()]);\ntx.set(events.docs[0].ref, data);",
    added:
      "await projectRef(db, id).collection(RECORD_COLLECTIONS.events).add(data);",
    helped:
      "function eventAt(one) { return child(db, id, RECORD_COLLECTIONS.events, one); }\ntx.delete(eventAt(data.id));",
    helpedByArrow:
      "const found = async () => (await projectRef(db, id).collection(RECORD_COLLECTIONS.events).get()).docs;\nfor (const doc of await found()) tx.delete(doc.ref);",
    factsRead: "await sourceFactsOf(db, id).doc(data.id).delete();",
    wholeCollection:
      "await db.recursiveDelete(projectRef(db, id).collection(RECORD_COLLECTIONS.events));",
  };
  const fine = {
    reads:
      "const found = await projectRef(db, id).collection(RECORD_COLLECTIONS.events).get();\nconst byId = new Map();\nfor (const doc of found.docs) byId.set(doc.id, doc.data());\nreturn byId;",
    helpedRead:
      "const titles = async () => (await projectRef(db, id).collection(RECORD_COLLECTIONS.events).get()).docs.map((doc) => doc.data().title);\nconst found = new Set(await titles());\nfound.delete('x');\nfor (const title of await titles()) tx.set(projectRef(db, id), { title });",
    wholeProject: "await db.recursiveDelete(projectRef(db, id));",
    elsewhere:
      "const [project, events] = await Promise.all([projectRef(db, id).get(), projectRef(db, id).collection(RECORD_COLLECTIONS.events).get()]);\nif (events.docs.length) tx.set(project.ref, data);",
    otherRef:
      "const ref = child(db, id, RECORD_COLLECTIONS.sources, data.id);\nconst source = (await tx.get(ref)).data();\ntx.set(db.collection(RECORD_COLLECTIONS.sourceKeys).doc(source.key), data);",
  };
  const root = await fixture(
    Object.fromEntries([
      ...Object.entries({ ...around, ...fine }).map(([name, body]) => [
        `${store}/${name}Store.ts`,
        write(body),
      ]),
      [`${store}/evidenceStore.ts`, write(around.direct)],
      [`${store}/any.test.ts`, write(around.direct)],
    ]),
  );
  assert.deepEqual(
    (await collectArchitectureViolations(root))
      .filter((item) => item.code === "evidence-write-skips-mark")
      .map((item) => item.file)
      .sort(),
    Object.keys(around)
      .map((name) => `${store}/${name}Store.ts`)
      .sort(),
  );
});
