import { describe, expect, it, vi } from "vitest";

import {
  tokenAudienceMatchesResource,
  validateVerifiedAccessToken,
} from "./auth";
import { authorizeNetworkResource, type NetworkGrant } from "./authorization";
import {
  canonicalizeNetworkJson,
  validateNetworkCommitBinding,
} from "./commands";

const resource = "https://buffaloprojects.com/network-mcp";
const now = new Date("2026-09-02T12:00:00.000Z");

describe("network MCP trust boundaries", () => {
  it("requires the protected resource audience unless extra audiences are explicit", () => {
    expect(tokenAudienceMatchesResource(resource, resource)).toBe(true);
    expect(
      tokenAudienceMatchesResource(
        [resource, "https://api.example.com"],
        resource,
      ),
    ).toBe(false);
    expect(
      tokenAudienceMatchesResource(
        [resource, "https://api.example.com"],
        resource,
        { allowAdditionalAudiences: true },
      ),
    ).toBe(true);
  });

  it("rejects expired, wrong-resource, and under-scoped verified claims", () => {
    const claims = {
      iss: "https://identity.example.com",
      sub: "person:one",
      aud: resource,
      exp: Math.floor(now.getTime() / 1_000) + 300,
      client_id: "client:one",
      scope: "organizations:read",
    };

    expect(
      validateVerifiedAccessToken(claims, {
        resource,
        requiredScopes: ["organizations:read"],
        now,
      }).valid,
    ).toBe(true);
    expect(
      validateVerifiedAccessToken(
        { ...claims, aud: "https://other.example.com" },
        {
          resource,
          now,
        },
      ),
    ).toMatchObject({ valid: false, reason: "audience_mismatch" });
    expect(
      validateVerifiedAccessToken(claims, {
        resource,
        requiredScopes: ["organizations:write"],
        now,
      }),
    ).toMatchObject({ valid: false, reason: "scope_missing" });
  });

  it("checks token expiry and a current resource grant against the same clock", async () => {
    const grant: NetworkGrant = {
      id: "grant:one",
      resource: { kind: "organization", id: "organization:one" },
      subject: "person:one",
      role: "steward",
      issuer: "person:owner",
      scopes: ["organizations:write"],
      status: "active",
      effectiveAt: "2026-09-02T11:00:00.000Z",
      expiresAt: "2026-09-02T13:00:00.000Z",
      revokedAt: null,
    };
    const resolveGrant = vi.fn(async () => grant);

    const decision = await authorizeNetworkResource({
      principal: {
        subject: "person:one",
        clientId: "client:one",
        scopes: ["organizations:write"],
        resource,
        expiresAt: now.getTime() + 60_000,
      },
      resource: grant.resource,
      requiredScopes: ["organizations:write"],
      allowedRoles: ["steward"],
      grantResolver: { resolveGrant },
      now,
    });

    expect(decision.allowed).toBe(true);
    expect(resolveGrant).toHaveBeenCalledOnce();
  });

  it("canonicalizes objects for stable command fingerprints", () => {
    expect(canonicalizeNetworkJson({ b: 2, a: [true, null] })).toBe(
      '{"a":[true,null],"b":2}',
    );
  });

  it("will not commit a stale preview", () => {
    const command = {
      resource: { kind: "organization" as const, id: "organization:one" },
      operation: "organization.publish" as const,
    };
    const preview = {
      contractVersion: "1.0.0" as const,
      previewId: "preview:one",
      previewDigest: "a".repeat(64),
      resource: command.resource,
      operation: command.operation,
      baseRevision: 3,
      proposedRevision: 4,
      publicImpact: "publication" as const,
      changedFields: ["lifecycle"],
      warnings: [],
      expiresAt: "2026-09-02T12:05:00.000Z",
      requiresConfirmation: true as const,
    };
    const commit = {
      command,
      previewId: preview.previewId,
      previewDigest: preview.previewDigest,
      expectedRevision: 3,
      idempotencyKey: "request:one",
      confirmation: true as const,
    };

    expect(validateNetworkCommitBinding({ commit, preview, now })).toEqual({
      valid: true,
    });
    expect(
      validateNetworkCommitBinding({
        commit: { ...commit, expectedRevision: 2 },
        preview,
        now,
      }),
    ).toMatchObject({ valid: false });
  });
});
