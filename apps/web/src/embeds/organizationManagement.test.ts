import { writeOrganizationEmbedConfiguration } from "./organizationManagementRepository";
import {
  organizationRecordFixture,
  organizationGrantFixture,
} from "@/organizations/testFixtures";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { describe, expect, it } from "vitest";

import type { EmbedConfigurationV1 } from "./contracts";
import { organizationEmbedCommandSchema } from "@/embeds/organizationManagementContract";
import {
  createOrganizationEmbedHandlers,
  OrganizationEmbedConflict,
  OrganizationEmbedUnavailable,
  prepareOrganizationEmbedConfiguration,
  type OrganizationEmbedDependencies,
} from "./organizationManagement";

const organizationId = "organization:test-owner";
const subject = {
  uid: "owner",
  email: "owner@example.org",
  emailVerified: true,
};
const command = {
  expectedOrganizationRevision: 3,
  expectedUpdatedAt: null,
  enabled: true,
  allowedOrigins: ["https://example.org"],
  theme: "system",
} as const;

function request(body: {
  readonly expectedOrganizationRevision: number;
  readonly expectedUpdatedAt: string | null | undefined;
  readonly enabled: boolean;
  readonly allowedOrigins: readonly string[];
  readonly theme: "system";
}): Request {
  return new Request(
    "https://buffaloprojects.com/api/manage/organizations/test/embed",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
}

function fixture(
  options: {
    signedIn?: boolean;
    permitted?: boolean;
    revokedDuringWrite?: boolean;
  } = {},
) {
  let stored: EmbedConfigurationV1 | null = null;
  let writes = 0;
  const dependencies = {
    authenticate: async () => (options.signedIn === false ? null : subject),
    authorize: async () =>
      options.permitted === false ? null : { organizationId, revision: 3 },
    read: async () => stored,
    write: async (input) => {
      if (options.revokedDuringWrite) {
        throw new OrganizationEmbedUnavailable();
      }
      stored = prepareOrganizationEmbedConfiguration(
        input.organizationId,
        input.command,
        stored,
        new Date("2026-09-05T12:00:00.000Z"),
      );
      writes += 1;
      return stored;
    },
  } satisfies OrganizationEmbedDependencies;
  return {
    handlers: createOrganizationEmbedHandlers(dependencies),
    read: () => stored,
    writes: () => writes,
  };
}

describe("Organization website distribution", () => {
  it("requires authentication and a grant without leaking configuration", async () => {
    const anonymous = fixture({ signedIn: false });
    expect(
      (
        await anonymous.handlers.GET(
          new Request("https://example.org"),
          organizationId,
        )
      ).status,
    ).toBe(401);
    const unauthorized = fixture({ permitted: false });
    expect(
      (await unauthorized.handlers.PUT(request(command), organizationId))
        .status,
    ).toBe(404);
    expect(unauthorized.writes()).toBe(0);
    const revoked = fixture({ revokedDuringWrite: true });
    expect(
      (await revoked.handlers.PUT(request(command), organizationId)).status,
    ).toBe(404);
  });

  it("enables exact websites, protects concurrent changes, and revokes installed copies", async () => {
    const test = fixture();
    const saved = await test.handlers.PUT(request(command), organizationId);
    expect(saved.status).toBe(200);
    expect(saved.headers.get("Cache-Control")).toBe("private, no-store");
    expect(test.read()).toMatchObject({
      resourceId: organizationId,
      allowedOrigins: ["https://example.org"],
      revokedAt: null,
    });
    expect(
      (await test.handlers.PUT(request(command), organizationId)).status,
    ).toBe(409);
    expect(test.writes()).toBe(1);
    const revoked = await test.handlers.PUT(
      request({
        ...command,
        enabled: false,
        expectedUpdatedAt: test.read()?.updatedAt,
      }),
      organizationId,
    );
    expect(revoked.status).toBe(200);
    expect(test.read()?.revokedAt).not.toBeNull();
    expect(test.writes()).toBe(2);
  });

  it("rejects wildcard, credentialed, insecure, and path-based origins before writing", async () => {
    for (const origin of [
      "https://*.example.org",
      "https://owner:password@example.org",
      "http://example.org",
      "https://example.org/path",
    ]) {
      const test = fixture();
      expect(
        (
          await test.handlers.PUT(
            request({ ...command, allowedOrigins: [origin] }),
            organizationId,
          )
        ).status,
      ).toBe(400);
      expect(test.writes()).toBe(0);
    }
    const test = fixture();
    expect(
      (
        await test.handlers.PUT(
          request({ ...command, expectedOrganizationRevision: 2 }),
          organizationId,
        )
      ).status,
    ).toBe(409);
    expect(test.writes()).toBe(0);
  });

  it("normalizes duplicate origins and retains creation time across updates", () => {
    const first = prepareOrganizationEmbedConfiguration(
      organizationId,
      organizationEmbedCommandSchema.parse({
        ...command,
        allowedOrigins: ["https://EXAMPLE.org/", "https://example.org"],
      }),
      null,
      new Date("2026-09-05T12:00:00.000Z"),
    );
    expect(first.allowedOrigins).toEqual(["https://example.org"]);
    const second = prepareOrganizationEmbedConfiguration(
      organizationId,
      organizationEmbedCommandSchema.parse({
        ...command,
        expectedUpdatedAt: first.updatedAt,
      }),
      first,
      new Date(first.updatedAt),
    );
    expect(second.createdAt).toBe(first.createdAt);
    expect(second.updatedAt > first.updatedAt).toBe(true);
    expect(() =>
      prepareOrganizationEmbedConfiguration(
        organizationId,
        organizationEmbedCommandSchema.parse(command),
        first,
      ),
    ).toThrow(OrganizationEmbedConflict);
  });
});

describe("organization embed authority at commit", () => {
  function persistence() {
    const fixture = createFirestoreFixture();
    fixture.seed(
      `organizationsV2/${organizationId}`,
      organizationRecordFixture({
        id: organizationId,
        revision: command.expectedOrganizationRevision,
      }),
    );
    fixture.seed(
      `organizationsV2/${organizationId}/grants/owner`,
      organizationGrantFixture({ organizationId, subjectId: subject.uid }),
    );
    return fixture;
  }

  it("writes only after the current Organization and grant allow publication", async () => {
    const fixture = persistence();
    await expect(
      writeOrganizationEmbedConfiguration(
        { organizationId, subject, command },
        fixture.db,
      ),
    ).resolves.toMatchObject({
      resourceType: "organization",
      resourceId: organizationId,
    });
    expect(
      fixture.values.has(
        `embedConfigurationsV1/organization:${organizationId}`,
      ),
    ).toBe(true);
  });

  it("rechecks revoked grants before creating distribution settings", async () => {
    const fixture = persistence();
    fixture.seed(
      `organizationsV2/${organizationId}/grants/owner`,
      organizationGrantFixture({
        organizationId,
        subjectId: subject.uid,
        status: "revoked",
        revokedAt: "2026-09-03T00:00:00.000Z",
      }),
    );
    await expect(
      writeOrganizationEmbedConfiguration(
        { organizationId, subject, command },
        fixture.db,
      ),
    ).rejects.toBeInstanceOf(OrganizationEmbedUnavailable);
    expect(
      fixture.values.has(
        `embedConfigurationsV1/organization:${organizationId}`,
      ),
    ).toBe(false);
  });

  it("keeps stored Organization identity admission instead of hydrating over a mismatch", async () => {
    const fixture = persistence();
    fixture.seed(
      `organizationsV2/${organizationId}`,
      organizationRecordFixture({
        id: "organization:other",
        revision: command.expectedOrganizationRevision,
      }),
    );
    await expect(
      writeOrganizationEmbedConfiguration(
        { organizationId, subject, command },
        fixture.db,
      ),
    ).rejects.toBeInstanceOf(OrganizationEmbedUnavailable);
    expect(
      fixture.values.has(
        `embedConfigurationsV1/organization:${organizationId}`,
      ),
    ).toBe(false);
  });
});
