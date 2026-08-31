import { describe, expect, it } from "vitest";

import {
  defineQueryProjection,
  InvalidQueryProjectionError,
  QUERY_PROJECTION_CONTRACT_VERSION,
} from "./index";

describe("query projection contracts", () => {
  it("allows repeated immutable values without mistaking them for cycles", () => {
    const shared = { label: "One Organization identity" };
    const projection = defineQueryProjection({
      contractVersion: QUERY_PROJECTION_CONTRACT_VERSION,
      id: "public.buffalo-now",
      kind: "buffalo-now",
      version: "1.0.0",
      generatedAt: "2026-08-31T12:00:00.000Z",
      scope: { kind: "public" },
      evidence: [],
      data: { identity: shared, relatedIdentity: shared },
    });

    expect(projection.data.identity).toBe(projection.data.relatedIdentity);
    expect(Object.isFrozen(shared)).toBe(true);
  });

  it("defines an immutable public Buffalo Now projection", () => {
    const projection = defineQueryProjection({
      contractVersion: QUERY_PROJECTION_CONTRACT_VERSION,
      id: "public.buffalo-now",
      kind: "buffalo-now",
      version: "1.0.0",
      generatedAt: "2026-08-31T12:00:00.000Z",
      scope: { kind: "public" },
      evidence: [
        {
          sourceId: "events.buffalo-open-coffee",
          observedAt: "2026-08-31T11:00:00.000Z",
        },
      ],
      data: { counts: { jobs: 12, events: 4 } },
    });

    expect(projection.kind).toBe("buffalo-now");
    expect(Object.isFrozen(projection)).toBe(true);
    expect(Object.isFrozen(projection.scope)).toBe(true);
    expect(Object.isFrozen(projection.data)).toBe(true);
  });

  it("keeps the public Buffalo field distinct from private Project Field", () => {
    const field = defineQueryProjection({
      contractVersion: QUERY_PROJECTION_CONTRACT_VERSION,
      id: "public.buffalo-field",
      kind: "buffalo-field",
      version: "1.0.0",
      generatedAt: "2026-08-31T12:00:00.000Z",
      scope: { kind: "public" },
      evidence: [],
      data: { items: [] },
    });

    expect(field.scope).toEqual({ kind: "public" });
    expect(() =>
      defineQueryProjection({
        ...field,
        scope: {
          kind: "project",
          projectId: "private-project",
          retention: "owner-controlled",
        },
      }),
    ).toThrow("buffalo-field is public Intelligence, not private context");
  });

  it("requires private interpretations to name ephemeral or Project scope", () => {
    expect(() =>
      defineQueryProjection({
        contractVersion: QUERY_PROJECTION_CONTRACT_VERSION,
        id: "public.strongest-moves",
        kind: "strongest-moves",
        version: "1.0.0",
        generatedAt: "2026-08-31T12:00:00.000Z",
        scope: { kind: "public" },
        evidence: [],
        data: { moves: [] },
      }),
    ).toThrow(
      expect.objectContaining({
        issues: expect.arrayContaining([
          "strongest-moves requires working-context or Project scope",
        ]),
      }),
    );
  });

  it("keeps owner work and action review behind Project scope", () => {
    expect(() =>
      defineQueryProjection({
        contractVersion: QUERY_PROJECTION_CONTRACT_VERSION,
        id: "context.action-review",
        kind: "action-review",
        version: "1.0.0",
        generatedAt: "2026-08-31T12:00:00.000Z",
        scope: {
          kind: "working-context",
          contextId: "working-1",
          retention: "ephemeral",
        },
        evidence: [],
        data: { actions: [] },
      }),
    ).toThrow(InvalidQueryProjectionError);
  });

  it("rejects malformed serialized projections without a raw TypeError", () => {
    const malformed = JSON.parse(`{
      "contractVersion": "1.0.0",
      "id": "public.buffalo-now",
      "kind": "buffalo-now",
      "scope": { "kind": "public" }
    }`);

    expect(() => defineQueryProjection(malformed)).toThrow(
      InvalidQueryProjectionError,
    );
  });
});
