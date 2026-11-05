import { describe, expect, it } from "vitest";
import { z } from "zod";

import { CohortCapabilityError } from "@/cohorts/capabilities";
import { CohortPolicyError } from "@/cohorts/policy";
import { CohortRepositoryError } from "@/cohorts/repository";
import { OrganizationCapabilityError } from "@/organizations/capabilities";
import { SpaceCapabilityError } from "@/spaces/capabilities";

import { expectedRevisionFrom, mapCohortError, requestIdFrom } from "./_shared";
import { readJsonRecord } from "@/lib/http/body";

describe("Cohort error boundary", () => {
  it.each([
    [
      new OrganizationCapabilityError("unauthorized", "private organization"),
      403,
    ],
    [new SpaceCapabilityError("unauthorized", "private space"), 404],
    [new SpaceCapabilityError("conflict", "stale request"), 409],
    [new SpaceCapabilityError("invalid-command", "invalid time"), 400],
    [new CohortCapabilityError("forbidden", "private cohort"), 404],
    [new CohortCapabilityError("invalid-input", "invalid name"), 400],
    [new CohortPolicyError("invalid-invitation", "secret token"), 404],
    [new CohortPolicyError("invalid-transition", "closed"), 400],
    [new CohortRepositoryError("not-found", "private record"), 404],
    [
      new CohortRepositoryError("revision-conflict", "stale", {
        expectedRevision: 1,
        actualRevision: 2,
      }),
      409,
    ],
    [new CohortRepositoryError("already-exists", "duplicate"), 409],
    [new CohortRepositoryError("idempotency-conflict", "duplicate"), 409],
    [new CohortRepositoryError("invalid-record", "private data"), 500],
    [new Error("internal secret"), 500],
  ])("maps %s to %s without caching private details", async (error, status) => {
    const response = mapCohortError(error);
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const body = await response.text();
    expect(body).not.toMatch(
      /private record|private cohort|secret token|internal secret|private data/,
    );
  });

  it("rejects malformed JSON and scalar payloads with controlled validation errors", async () => {
    for (const body of ["{", "null", "[]"]) {
      await expect(
        readJsonRecord(
          new Request("https://example.org", { method: "POST", body }),
        ),
      ).rejects.toBeInstanceOf(z.ZodError);
    }
    await expect(
      readJsonRecord(
        new Request("https://example.org", {
          method: "POST",
          body: '{"expectedRevision":2}',
        }),
      ),
    ).resolves.toEqual({ expectedRevision: 2 });
    expect(expectedRevisionFrom({ expectedRevision: 2 })).toBe(2);
    expect(() => expectedRevisionFrom({ expectedRevision: 0 })).toThrow();
    expect(requestIdFrom({})).toBeNull();
    expect(requestIdFrom({ requestId: " retry-1 " })).toBe("retry-1");
    expect(() => requestIdFrom({ requestId: " " })).toThrow();
    const invalid = z.string().safeParse(42);
    if (invalid.success) {
      throw new Error("Expected invalid fixture");
    }
    expect(mapCohortError(invalid.error).status).toBe(400);
  });
});
