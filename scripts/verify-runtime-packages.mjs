#!/usr/bin/env node

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";

const packages = [
  "@buffalo/module-contracts",
  "@buffalo/projection-contracts",
  "@buffalo/capability-runtime",
  "@buffalo/surface-runtime",
];

for (const packageName of packages) {
  const packageDirectory = packageName.slice("@buffalo/".length);
  rmSync(new URL(`../packages/${packageDirectory}/dist`, import.meta.url), {
    force: true,
    recursive: true,
  });
  execFileSync("pnpm", ["--filter", packageName, "build"], {
    cwd: new URL("..", import.meta.url),
    stdio: "inherit",
  });
}

const moduleContracts = await import(
  new URL("../packages/module-contracts/dist/index.js", import.meta.url)
);
const projectionContracts = await import(
  new URL("../packages/projection-contracts/dist/index.js", import.meta.url)
);
const capabilityRuntime = await import(
  new URL("../packages/capability-runtime/dist/index.js", import.meta.url)
);
const surfaceRuntime = await import(
  new URL("../packages/surface-runtime/dist/index.js", import.meta.url)
);

assert.equal(moduleContracts.BUFFALO_MODULE_CONTRACT_VERSION, "2.0.0");

const manifest = moduleContracts.defineBuffaloModule({
  contractVersion: moduleContracts.BUFFALO_MODULE_CONTRACT_VERSION,
  id: "runtime-smoke",
  version: "1.0.0",
  description: "Clean-package smoke contract.",
  records: [
    {
      id: "runtime-smoke.record",
      version: "1.0.0",
      description: "Serializable smoke record.",
      stateClass: "read_projection",
      canonicalOwner: "runtime/records#SmokeRecord",
      schema: "runtime/records#SmokeRecord",
    },
  ],
  sources: [],
  changes: [],
  capabilities: [],
  renderers: [
    {
      id: "runtime-smoke.object-renderer",
      version: "1.0.0",
      description: "Smoke Object renderer.",
      records: ["runtime-smoke.record"],
      surfaces: ["object"],
      states: ["first_use"],
      renderer: "runtime/renderers#renderSmokeObject",
    },
  ],
  policies: [],
  evaluations: [],
});

assert.deepEqual(moduleContracts.validateBuffaloModuleManifest(manifest), []);
assert.deepEqual(capabilityRuntime.createCapabilityRegistry([manifest]).discover(), []);

const projection = projectionContracts.defineQueryProjection({
  contractVersion: projectionContracts.QUERY_PROJECTION_CONTRACT_VERSION,
  id: "runtime.comparison",
  kind: "comparison",
  version: "1.0.0",
  generatedAt: "2026-08-31T18:00:00.000Z",
  scope: { kind: "public" },
  evidence: [],
  data: { status: "smoke" },
});

assert.equal(projection.kind, "comparison");

const compiled = surfaceRuntime
  .createSurfaceRuntime(manifest.renderers)
  .compile({
    id: "runtime:smoke",
    recordType: "runtime-smoke.record",
    state: "first_use",
    allowedSurfaces: ["object"],
    source: {
      id: "runtime:source",
      label: "Runtime smoke source",
      url: "https://buffaloprojects.com/",
    },
    observation: { observedAt: "2026-08-31T18:00:00.000Z" },
    uncertainty: { level: "none" },
    authority: {
      kind: "operator",
      id: "buffalo-projects",
      label: "Buffalo Projects",
    },
    nextAction: { id: "inspect", label: "Inspect" },
    permission: {
      status: "granted",
      purpose: "Verify clean package runtime compatibility",
      subject: "runtime:smoke",
    },
    data: { status: "smoke" },
  });

assert.equal(compiled.ok, true);
console.log("ADR 0007 runtime packages: clean build and exported runtime verified.");
