import { describe, expect, it } from "vitest";

import {
  createOrganizationCapabilities,
  type OrganizationCapabilities,
} from "@/organizations/capabilities";
import {
  createOrganizationRepository,
  type OrganizationRepository,
} from "@/organizations/repository";
import {
  ORGANIZATION_ACTOR,
  ORGANIZATION_LATER,
  ORGANIZATION_NOW,
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizations/testFixtures";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import type { NetworkSubject } from "@/lib/http/networkAuth";

import {
  createOrganizationSourceHandlers,
  type OrganizationSourceRouteDependencies,
} from "./handler";

const subject: NetworkSubject = {
  uid: ORGANIZATION_ACTOR,
  email: "operator@example.org",
  emailVerified: true,
};

interface SourceConnectionBody {
  readonly schemaVersion: 1;
  readonly expectedRevision: number;
  readonly reason: string;
  readonly requestId: string;
  readonly sourceId: string;
  readonly canonicalUrl: string;
  readonly sourceOwnerName: string;
  readonly acquisitionMethod: string;
  readonly rights: string;
  readonly supportedDomains: readonly ("organizations" | "jobs")[];
}

interface SourceDisconnectionBody {
  readonly schemaVersion: 1;
  readonly expectedRevision: number;
  readonly reason: string;
  readonly requestId: string;
  readonly sourceId: string;
}

type SourceRequestBody = SourceConnectionBody | SourceDisconnectionBody;

function command(
  expectedRevision: number,
  requestId = "connect-source-1",
): SourceConnectionBody {
  return {
    schemaVersion: 1,
    expectedRevision,
    reason: "Connect the operator source",
    requestId,
    sourceId: "source:operator-site",
    canonicalUrl: "https://operator.example.org/organization",
    sourceOwnerName: "Operator source",
    acquisitionMethod: "Owner-provided URL",
    rights: "The source owner authorizes public references to these records.",
    supportedDomains: ["organizations" as const, "jobs" as const],
  };
}

function context() {
  return { params: Promise.resolve({ id: "organization:one" }) };
}

function request(method: "POST" | "DELETE", body: SourceRequestBody): Request {
  return new Request(
    "https://buffaloprojects.com/api/manage/organizations/organization:one/sources",
    {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    },
  );
}

interface SourceTestHarness {
  readonly handlers: ReturnType<typeof createOrganizationSourceHandlers>;
  readonly repository: OrganizationRepository;
  readonly capabilities: OrganizationCapabilities;
  readonly invalidated: string[];
}

async function harness(
  actor: NetworkSubject = subject,
): Promise<SourceTestHarness> {
  const fixture = createFirestoreFixture();
  const repository = createOrganizationRepository(fixture.db);
  const organization = organizationRecordFixture({ revision: 0 });
  await repository.create(organization, {
    actorId: ORGANIZATION_ACTOR,
    reason: "Create source test Organization",
    now: ORGANIZATION_NOW,
  });
  await repository.upsertGrant(organizationGrantFixture(), {
    actorId: ORGANIZATION_ACTOR,
    expectedRevision: 1,
    reason: "Grant source test owner access",
    changedFields: ["grants"],
    now: ORGANIZATION_LATER,
  });
  const capabilities = createOrganizationCapabilities(repository);
  const invalidated: string[] = [];
  const dependencies = {
    authenticate: async () => actor,
    repository,
    capabilities: {
      connectSource: capabilities.connectSource,
    },
    invalidate: (nextOrganization) => {
      invalidated.push(nextOrganization.id);
    },
    now: () => ORGANIZATION_LATER,
  } satisfies OrganizationSourceRouteDependencies;
  return {
    handlers: createOrganizationSourceHandlers(dependencies),
    repository,
    capabilities,
    invalidated,
  };
}

describe("Organization source management handlers", () => {
  it("connects, replays only the same payload, and withdraws a source", async () => {
    const testHarness = await harness();
    const first = await testHarness.handlers.POST(
      request("POST", command(2)),
      context(),
    );

    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({
      ok: true,
      revision: 3,
      source: { sourceId: "source:operator-site", status: "active" },
      publicImpact: "changed",
    });
    expect(testHarness.invalidated).toEqual(["organization:one"]);

    const replay = await testHarness.handlers.POST(
      request("POST", command(2)),
      context(),
    );
    expect(replay.status).toBe(200);
    expect(await replay.json()).toMatchObject({
      ok: true,
      revision: 3,
      source: { status: "active" },
    });

    const conflictingReplay = await testHarness.handlers.POST(
      request("POST", {
        ...command(2),
        rights: "A different authorization statement.",
      }),
      context(),
    );
    expect(conflictingReplay.status).toBe(409);
    expect(await conflictingReplay.json()).toMatchObject({
      error: expect.stringContaining("request id"),
    });

    const withdrawn = await testHarness.handlers.DELETE(
      request("DELETE", {
        schemaVersion: 1,
        expectedRevision: 3,
        reason: "Withdraw the operator source",
        requestId: "disconnect-source-1",
        sourceId: "source:operator-site",
      }),
      context(),
    );
    expect(withdrawn.status).toBe(200);
    expect(await withdrawn.json()).toMatchObject({
      ok: true,
      revision: 4,
      source: { status: "withdrawn" },
      publicImpact: "changed",
    });
    await expect(
      testHarness.repository.listSourceConnections("organization:one"),
    ).resolves.toMatchObject([{ status: "withdrawn" }]);
  });

  it("keeps authentication and optimistic revision boundaries at the handler seam", async () => {
    const testHarness = await harness();
    const unauthorizedDependencies = {
      authenticate: async () => null,
      repository: testHarness.repository,
      capabilities: {
        connectSource: testHarness.capabilities.connectSource,
      },
      invalidate: () => undefined,
      now: () => ORGANIZATION_LATER,
    } satisfies OrganizationSourceRouteDependencies;
    const unauthorizedHandlers = createOrganizationSourceHandlers(
      unauthorizedDependencies,
    );
    const unauthorized = await unauthorizedHandlers.POST(
      request("POST", command(2)),
      context(),
    );
    expect(unauthorized.status).toBe(401);

    const stale = await testHarness.handlers.POST(
      request("POST", command(1, "stale-source")),
      context(),
    );
    expect(stale.status).toBe(409);
    expect(testHarness.invalidated).toEqual([]);
  });
});

describe("source verified-email boundary", () => {
  it("allows unverified reads but blocks connecting and disconnecting sources", async () => {
    const { handlers, repository, invalidated } = await harness({
      ...subject,
      emailVerified: false,
    });
    expect(
      (
        await handlers.GET(
          new Request("https://example.org/sources"),
          context(),
        )
      ).status,
    ).toBe(200);
    expect(
      (await handlers.POST(request("POST", command(2)), context())).status,
    ).toBe(403);
    expect(
      (
        await handlers.DELETE(
          request("DELETE", {
            schemaVersion: 1,
            expectedRevision: 2,
            reason: "Disconnect source",
            requestId: "disconnect",
            sourceId: "source:operator-site",
          }),
          context(),
        )
      ).status,
    ).toBe(403);
    expect(await repository.listSourceConnections("organization:one")).toEqual(
      [],
    );
    expect((await repository.get("organization:one"))?.revision).toBe(2);
    expect(invalidated).toEqual([]);
  });
});
