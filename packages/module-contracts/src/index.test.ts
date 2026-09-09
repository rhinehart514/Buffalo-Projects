import { describe, expect, it } from "vitest";

import {
  BUFFALO_MODULE_CONTRACT_VERSION,
  defineBuffaloModule,
  InvalidModuleManifestError,
  validateBuffaloModuleManifest,
  type BuffaloModuleManifest,
} from "./index";

const jobsManifest = {
  contractVersion: BUFFALO_MODULE_CONTRACT_VERSION,
  id: "jobs",
  version: "1.0.0",
  description: "Source-backed employment openings.",
  records: [
    {
      id: "jobs.opening",
      version: "1.0.0",
      description: "A source-owned opening.",
      stateClass: "public_intelligence",
      canonicalOwner: "jobs/records#openingOwner",
      schema: "jobs/records#openingSchema",
    },
  ],
  sources: [
    {
      id: "jobs.source",
      version: "1.0.0",
      description: "An official employment source.",
      authority: "source_owner",
      acquisition: "jobs/sources#acquire",
      supportsRecords: ["jobs.opening"],
    },
  ],
  changes: [
    {
      id: "jobs.opening-changed",
      version: "1.0.0",
      description: "A material opening change.",
      subjectRecords: ["jobs.opening"],
      detection: "jobs/changes#detectOpeningChange",
      materialWhen:
        "Pay, requirements, availability, or source status changed.",
    },
  ],
  capabilities: [
    {
      id: "jobs.compare",
      version: "1.0.0",
      description: "Compare selected openings.",
      records: ["jobs.opening"],
      input: "jobs/capabilities#compareInput",
      output: "jobs/capabilities#compareOutput",
      implementation: "jobs/capabilities#compare",
      requiredPermissions: [],
    },
    {
      id: "jobs.prepare-application-work",
      version: "1.0.0",
      description: "Prepare an application Work Product for owner review.",
      records: ["jobs.opening"],
      input: "jobs/capabilities#prepareApplicationInput",
      output: "jobs/capabilities#prepareApplicationOutput",
      implementation: "jobs/capabilities#prepareApplication",
      requiredPermissions: ["kernel/permissions#projectOwnerAction"],
    },
  ],
  renderers: [
    {
      id: "jobs.opening-card",
      version: "1.0.0",
      description: "An opening renderer for shared surfaces.",
      records: ["jobs.opening"],
      surfaces: ["explore", "object", "work"],
      states: ["first_use", "return"],
      renderer: "jobs/renderers#openingCard",
    },
  ],
  policies: [
    {
      id: "jobs.publication-policy",
      version: "1.0.0",
      description: "Opening publication and source authority rules.",
      appliesTo: ["jobs.opening"],
      policy: "jobs/policies#publication",
    },
  ],
  evaluations: [
    {
      id: "jobs.change-evaluation",
      version: "1.0.0",
      description: "Checks material opening change detection.",
      targets: ["jobs.opening-changed"],
      suite: "jobs/evaluations#openingChanges",
    },
  ],
} as const satisfies BuffaloModuleManifest;

describe("defineBuffaloModule", () => {
  it("accepts a complete namespaced manifest", () => {
    const manifest = defineBuffaloModule(jobsManifest);
    expect(manifest).toBe(jobsManifest);
    expect(Object.isFrozen(manifest.records)).toBe(true);
    expect(Object.isFrozen(manifest.records[0])).toBe(true);
    expect(validateBuffaloModuleManifest(jobsManifest)).toEqual([]);
  });

  it("rejects cross-module and missing references", () => {
    const invalid: BuffaloModuleManifest = {
      ...jobsManifest,
      records: [
        {
          ...jobsManifest.records[0],
          id: "events.opening",
        },
      ],
      sources: [
        {
          ...jobsManifest.sources[0],
          supportsRecords: ["jobs.unknown-record"],
        },
      ],
    };

    const issues = validateBuffaloModuleManifest(invalid);
    expect(issues).toContain("events.opening must use the jobs. namespace");
    expect(issues).toContain(
      "jobs.source references unknown contract jobs.unknown-record",
    );
    expect(() => defineBuffaloModule(invalid)).toThrow(
      InvalidModuleManifestError,
    );
  });

  it("rejects unversioned contracts and empty renderer surfaces", () => {
    const invalid = {
      ...jobsManifest,
      version: "next",
      renderers: [
        {
          ...jobsManifest.renderers[0],
          surfaces: [],
        },
      ],
    };

    expect(validateBuffaloModuleManifest(invalid)).toEqual(
      expect.arrayContaining([
        "module must use a numeric major.minor.patch version",
        "jobs.opening-card must name at least one surface family",
      ]),
    );
  });

  it("rejects speculative Action and Watch lifecycle facets", () => {
    const stale = {
      ...jobsManifest,
      actions: [],
      watches: [],
    };

    expect(validateBuffaloModuleManifest(stale)).toEqual(
      expect.arrayContaining([
        "manifest.actions is not an allowed contract field",
        "manifest.watches is not an allowed contract field",
      ]),
    );
  });

  it("rejects executable values in the serializable manifest", () => {
    const invalid = {
      ...jobsManifest,
      load: () => jobsManifest,
    };

    expect(validateBuffaloModuleManifest(invalid)).toContain(
      "manifest.load contains a non-serializable function",
    );
    expect(validateBuffaloModuleManifest(invalid)).toContain(
      "manifest.load is not an allowed contract field",
    );
  });

  it("rejects serializable unknown fields and circular values", () => {
    const unknownField = {
      ...jobsManifest,
      records: [{ ...jobsManifest.records[0], convenientAlias: "opening" }],
    };
    expect(validateBuffaloModuleManifest(unknownField)).toContain(
      "manifest.records.jobs.opening.convenientAlias is not an allowed contract field",
    );

    const circular: BuffaloModuleManifest & {
      self?: unknown;
    } = { ...jobsManifest };
    circular.self = circular;
    expect(validateBuffaloModuleManifest(circular)).toContain(
      "manifest.self must not contain circular references",
    );
  });

  it("does not misclassify shared nested object and array references as cycles", () => {
    const sharedObject = { label: "shared metadata" };
    const sharedArray = ["jobs.opening"];
    const aliases = {
      ...jobsManifest,
      sources: [
        {
          ...jobsManifest.sources[0],
          supportsRecords: sharedArray,
        },
      ],
      changes: [
        {
          ...jobsManifest.changes[0],
          subjectRecords: sharedArray,
        },
      ],
      metadata: {
        first: sharedObject,
        second: sharedObject,
        refs: sharedArray,
        refsAgain: sharedArray,
      },
    };

    const issues = validateBuffaloModuleManifest(aliases);

    expect(issues).toEqual([
      "manifest.metadata is not an allowed contract field",
    ]);
  });

  it("accepts a valid manifest with a shared array reference", () => {
    const sharedRecords = ["jobs.opening"] as const;
    const aliases = {
      ...jobsManifest,
      sources: [
        {
          ...jobsManifest.sources[0],
          supportsRecords: sharedRecords,
        },
      ],
      changes: [
        {
          ...jobsManifest.changes[0],
          subjectRecords: sharedRecords,
        },
      ],
    } satisfies BuffaloModuleManifest;

    expect(() => defineBuffaloModule(aliases)).not.toThrow();
  });

  it("rejects a self-referential array", () => {
    const circularRecords: unknown[] = ["jobs.opening"];
    circularRecords.push(circularRecords);
    const circular = {
      ...jobsManifest,
      sources: [
        {
          ...jobsManifest.sources[0],
          supportsRecords: circularRecords,
        },
      ],
    } as unknown as BuffaloModuleManifest;

    expect(validateBuffaloModuleManifest(circular)).toContain(
      "manifest.sources[0].supportsRecords[1] must not contain circular references",
    );
  });

  it("rejects malformed serialized manifests with structured issues", () => {
    const malformed = JSON.parse(`{
      "contractVersion": "1.0.0",
      "id": "jobs",
      "version": "1.0.0",
      "description": 42,
      "records": {}
    }`);

    expect(() => defineBuffaloModule(malformed)).toThrow(
      InvalidModuleManifestError,
    );
    expect(validateBuffaloModuleManifest(malformed)).toEqual(
      expect.arrayContaining([
        "manifest.description must be a string",
        "manifest.records must be an array",
        "manifest.sources must be an array",
        "manifest.capabilities must be an array",
      ]),
    );
  });
});
