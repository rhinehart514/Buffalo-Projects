import { describe, expect, it } from "vitest";

import type { RendererDefinition } from "@buffalo/module-contracts";

import {
  createSurfaceRuntime,
  InvalidRendererDescriptorError,
  parseSerializableValue,
  type SurfaceProjectionInput,
} from "./index";

const openingStartRenderer: RendererDefinition = {
  id: "jobs.opening-start",
  version: "1.0.0",
  description: "A compact source-backed opening start view.",
  records: ["jobs.opening"],
  surfaces: ["start"],
  states: ["first_use", "return"],
  renderer: "jobs/renderers#openingStart",
};

const openingObjectRenderer: RendererDefinition = {
  id: "jobs.opening-object",
  version: "1.0.0",
  description: "A source-backed opening object view.",
  records: ["jobs.opening"],
  surfaces: ["object"],
  states: ["first_use", "return"],
  renderer: "jobs/renderers#openingObject",
};

const projectWorkRenderer: RendererDefinition = {
  id: "projects.project-work",
  version: "1.0.0",
  description: "An owner-authorized Project work view.",
  records: ["projects.project"],
  surfaces: ["work"],
  states: ["return", "supervisory"],
  renderer: "projects/renderers#projectWork",
};

function projection(
  overrides: Partial<SurfaceProjectionInput> = {},
): SurfaceProjectionInput {
  return {
    id: "opening-1",
    recordType: "jobs.opening",
    state: "first_use",
    allowedSurfaces: ["object", "explore", "start"],
    source: {
      id: "source:employer",
      label: "Employer careers page",
      url: "https://example.test/careers/opening-1",
    },
    observation: { observedAt: "2026-08-31T15:00:00.000Z" },
    uncertainty: { level: "partial", note: "Compensation was not published." },
    authority: {
      kind: "source_owner",
      id: "organization:employer",
      label: "Example Employer",
    },
    nextAction: {
      id: "open-source",
      label: "Open the employer listing",
      href: "https://example.test/careers/opening-1",
    },
    permission: {
      status: "granted",
      purpose: "public discovery",
      subject: "public-reader",
    },
    data: {
      title: "Opening 1",
      facts: ["Buffalo", "Source checked"],
    },
    ...overrides,
  };
}

describe("surface runtime", () => {
  it("validates and freeze-clones serializable domain values", () => {
    const source = {
      name: "Organization",
      records: [{ id: "record-1", active: true }],
    };

    const parsed = parseSerializableValue(source);

    expect(parsed).toEqual(source);
    expect(parsed).not.toBe(source);
    expect(Object.isFrozen(parsed)).toBe(true);
  });

  it.each([
    ["undefined", { missing: undefined }],
    ["a function", { execute: () => "unsafe" }],
    ["a non-finite number", { score: Number.POSITIVE_INFINITY }],
    ["a class instance", new Date("2026-09-03T00:00:00.000Z")],
  ])("rejects %s at the serializable boundary", (_label, value) => {
    expect(() => parseSerializableValue(value)).toThrow(
      "Value is not serializable",
    );
  });

  it("selects the smallest allowed surface independent of registration order", () => {
    const reverse = createSurfaceRuntime([
      openingObjectRenderer,
      openingStartRenderer,
    ]);
    const forward = createSurfaceRuntime([
      openingStartRenderer,
      openingObjectRenderer,
    ]);

    expect(reverse.select(projection())).toEqual(forward.select(projection()));
    expect(reverse.select(projection())).toMatchObject({
      ok: true,
      surface: "start",
      renderer: { id: "jobs.opening-start" },
    });
  });

  it("honors a minimum surface without allowing a downgrade", () => {
    const result = createSurfaceRuntime([
      openingStartRenderer,
      openingObjectRenderer,
    ]).select(projection({ minimumSurface: "object" }));

    expect(result).toMatchObject({
      ok: true,
      surface: "object",
      renderer: { id: "jobs.opening-object" },
    });
  });

  it("preserves required slots and only returns inert renderer metadata", () => {
    const result = createSurfaceRuntime([openingStartRenderer]).compile(
      projection(),
    );

    expect(result).toMatchObject({
      ok: true,
      value: {
        surface: "start",
        state: "first_use",
        renderer: {
          id: "jobs.opening-start",
          reference: "jobs/renderers#openingStart",
        },
        slots: {
          source: { id: "source:employer" },
          observation: { observedAt: "2026-08-31T15:00:00.000Z" },
          uncertainty: { level: "partial" },
          authority: { kind: "source_owner" },
          nextAction: { id: "open-source" },
        },
      },
    });
    if (result.ok) {
      expect(result.value.renderer).not.toHaveProperty("render");
      expect(Object.isFrozen(result.value)).toBe(true);
      expect(Object.isFrozen(result.value.slots)).toBe(true);
    }
  });

  it("allows a projection with no optional payload", () => {
    const { data: _data, ...withoutData } = projection();
    const result = createSurfaceRuntime([openingStartRenderer]).compile(
      withoutData,
    );

    expect(result).toMatchObject({ ok: true });
    if (result.ok) {
      expect(result.value.projection).not.toHaveProperty("data");
    }
  });

  it.each([
    ["permission", { permission: undefined }, "missing_permission"],
    [
      "denied permission",
      { permission: { status: "denied" } },
      "permission_denied",
    ],
    ["source", { source: undefined }, "missing_source"],
    ["observation", { observation: undefined }, "missing_observation"],
    ["uncertainty", { uncertainty: undefined }, "missing_uncertainty"],
    ["authority", { authority: undefined }, "missing_authority"],
    ["next action", { nextAction: undefined }, "missing_next_action"],
  ] as const)("fails closed for missing %s", (_label, overrides, code) => {
    const result = createSurfaceRuntime([openingStartRenderer]).compile(
      projection(overrides as Partial<SurfaceProjectionInput>),
    );

    expect(result).toMatchObject({ ok: false, code });
  });

  it("does not use an incompatible renderer or an unallowed surface", () => {
    const result = createSurfaceRuntime([
      openingStartRenderer,
      projectWorkRenderer,
    ]).compile(projection({ allowedSurfaces: ["explore"] }));

    expect(result).toMatchObject({
      ok: false,
      code: "no_compatible_renderer",
    });
  });

  it("rejects unsafe action URLs before compilation", () => {
    const result = createSurfaceRuntime([openingStartRenderer]).compile(
      projection({
        nextAction: {
          id: "unsafe",
          label: "Unsafe",
          href: "javascript:alert(1)",
        },
      }),
    );

    expect(result).toMatchObject({ ok: false, code: "invalid_projection" });
  });

  it("keeps descriptor registration immutable and rejects executable fields", () => {
    const first = createSurfaceRuntime([openingStartRenderer]).renderers;
    expect(first).toHaveLength(1);
    expect(Object.isFrozen(first)).toBe(true);
    expect(() =>
      createSurfaceRuntime([...first, openingStartRenderer]),
    ).toThrow(InvalidRendererDescriptorError);

    const executable = {
      ...openingStartRenderer,
      render: () => "<div>unsafe</div>",
    };
    expect(() => createSurfaceRuntime([executable])).toThrow(
      InvalidRendererDescriptorError,
    );
  });

  it("rejects duplicate contract fields and malformed descriptor references", () => {
    const malformed = {
      ...openingStartRenderer,
      records: ["jobs.opening", "jobs.opening"],
      renderer: "./renderer.js",
    };

    // SAFETY: this test intentionally crosses the runtime boundary with malformed descriptor fields.
    expect(() => createSurfaceRuntime([malformed as RendererDefinition])).toThrow(
      expect.objectContaining({
        issues: expect.arrayContaining([
          "descriptor.records must not contain duplicates",
          "descriptor.renderer must be a module path and named export reference",
        ]),
      }),
    );
  });
});
