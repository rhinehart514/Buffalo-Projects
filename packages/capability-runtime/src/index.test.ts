import { describe, expect, it } from "vitest";
import { InvalidModuleManifestError } from "@buffalo/module-contracts";
import {
  CapabilityRegistry,
  DuplicateModuleIdError,
} from "./index";
import type { BuffaloModuleManifest } from "@buffalo/module-contracts";

const jobsManifest = {
  contractVersion: "2.0.0",
  id: "jobs",
  version: "1.0.0",
  description: "Job intelligence",
  records: [
    {
      id: "jobs.opening",
      version: "1.0.0",
      description: "An opening",
      stateClass: "public_intelligence",
      canonicalOwner: "jobs/owner#openingOwner",
      schema: "jobs/schema#opening",
    },
  ],
  sources: [],
  changes: [],
  capabilities: [
    {
      id: "jobs.compare",
      version: "1.0.0",
      description: "Compare openings",
      records: ["jobs.opening"],
      input: "jobs/schema#openingPair",
      output: "jobs/schema#comparison",
      implementation: "jobs/capabilities#compare",
      requiredPermissions: [],
    },
    {
      id: "jobs.prepare",
      version: "1.0.0",
      description: "Prepare an application",
      records: ["jobs.opening"],
      input: "jobs/schema#opening",
      output: "jobs/schema#application",
      implementation: "jobs/capabilities#prepare",
      requiredPermissions: ["kernel/permissions#projectOwnerAction"],
    },
  ],
  renderers: [],
  policies: [],
  evaluations: [],
} satisfies BuffaloModuleManifest;

const eventsManifest = {
  ...jobsManifest,
  id: "events",
  description: "Event intelligence",
  records: [],
  capabilities: [
    {
      id: "events.compare",
      version: "1.0.0",
      description: "Compare events",
      records: [],
      input: "events/schema#eventPair",
      output: "events/schema#comparison",
      implementation: "events/capabilities#compare",
      requiredPermissions: [],
    },
  ],
} satisfies BuffaloModuleManifest;

describe("CapabilityRegistry", () => {
  it("registers trusted manifests and discovers immutable descriptors", () => {
    const registry = new CapabilityRegistry([jobsManifest]);
    const descriptor = registry
      .discover({
        recordIds: ["jobs.opening"],
        grantedPermissions: ["kernel/permissions#projectOwnerAction"],
      })
      .find(({ id }) => id === "jobs.prepare");

    expect(descriptor).toBeDefined();
    if (!descriptor) throw new Error("Expected a Jobs capability descriptor");

    expect(descriptor).toMatchObject({
      id: "jobs.prepare",
      moduleId: "jobs",
      implementation: "jobs/capabilities#prepare",
      recordIds: ["jobs.opening"],
    });
    expect("actionIds" in descriptor).toBe(false);
    expect(typeof descriptor.implementation).toBe("string");
    expect(Object.isFrozen(descriptor)).toBe(true);
    expect(Object.isFrozen(descriptor.requiredPermissions)).toBe(true);
  });

  it("filters by module, record, and granted permission context", () => {
    const registry = new CapabilityRegistry([jobsManifest, eventsManifest]);

    expect(
      registry.discover({ moduleIds: ["events"] }).map(({ id }) => id),
    ).toEqual(["events.compare"]);
    expect(
      registry.discover({ recordIds: ["jobs.opening"] }).map(({ id }) => id),
    ).toEqual(["jobs.compare", "jobs.prepare"]);
    expect(
      registry
        .discover({
          grantedPermissions: ["kernel/permissions#projectOwnerAction"],
        })
        .map(({ id }) => id),
    ).toEqual(["jobs.compare", "jobs.prepare", "events.compare"]);
    expect(
      registry.discover({ grantedPermissions: [] }).map(({ id }) => id),
    ).toEqual(["jobs.compare", "events.compare"]);
  });

  it("progressively narrows the descriptor set without loading implementations", () => {
    const registry = new CapabilityRegistry([jobsManifest, eventsManifest]);
    const stages = registry.selectProgression([
      {},
      { moduleIds: ["jobs"] },
      { recordIds: ["jobs.opening"] },
      { grantedPermissions: ["kernel/permissions#projectOwnerAction"] },
    ]);

    expect(
      stages.map(({ capabilities }) => capabilities.map(({ id }) => id)),
    ).toEqual([
      ["jobs.compare", "jobs.prepare", "events.compare"],
      ["jobs.compare", "jobs.prepare"],
      ["jobs.compare", "jobs.prepare"],
      ["jobs.compare", "jobs.prepare"],
    ]);
    expect(stages[2]?.context).toEqual({ recordIds: ["jobs.opening"] });
  });

  it("rejects duplicate module and contract ids atomically", () => {
    const registry = new CapabilityRegistry([jobsManifest]);

    expect(() => registry.register(eventsManifest)).not.toThrow();
    expect(() => registry.register(eventsManifest)).toThrow(
      DuplicateModuleIdError,
    );

    const duplicateContract = {
      ...eventsManifest,
      capabilities: [
        eventsManifest.capabilities[0]!,
        { ...eventsManifest.capabilities[0]! },
      ],
    } satisfies BuffaloModuleManifest;
    expect(() => new CapabilityRegistry().register(duplicateContract)).toThrow(
      InvalidModuleManifestError,
    );
    expect(registry.moduleCount).toBe(2);
    expect(registry.capabilityCount).toBe(3);
  });

  it("rejects invalid manifests before changing registry state", () => {
    const registry = new CapabilityRegistry();
    const invalid = {
      ...jobsManifest,
      id: "Jobs",
    } satisfies BuffaloModuleManifest;

    expect(() => registry.register(invalid)).toThrow(
      InvalidModuleManifestError,
    );
    expect(registry.moduleCount).toBe(0);
    expect(registry.capabilityCount).toBe(0);
  });

  it("supports bounded progressive selection", () => {
    const registry = new CapabilityRegistry([jobsManifest, eventsManifest]);

    expect(registry.select({}, { limit: 1 }).map(({ id }) => id)).toEqual([
      "jobs.compare",
    ]);
    expect(() => registry.select({}, { limit: -1 })).toThrow(RangeError);
  });
});
