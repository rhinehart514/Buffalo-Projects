import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizations/testFixtures";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import {
  spaceGrantFixture,
  spaceRecordFixture,
  spaceRequestFixture,
} from "@/spaces/testFixtures";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import { GET as resources } from "../resources/route";
import { POST as publish } from "./[spaceId]/publish/route";
import { GET as requests } from "./[spaceId]/requests/route";
import { POST as withdraw } from "./[spaceId]/withdraw/route";

const bindings = [
  [adminAuth, "verifyIdToken"],
  [adminDb, "collection"],
  [adminDb, "collectionGroup"],
  [adminDb, "runTransaction"],
] as const;
const originals = bindings.map(([target, key]) =>
  Object.getOwnPropertyDescriptor(target, key),
);
let fixture: ReturnType<typeof createFirestoreFixture>;
let subject = "person:manager";
const context = { params: Promise.resolve({ spaceId: "space:one" }) };
function request<Body>(method = "GET", body?: Body, authenticated = true) {
  return new Request("https://example.org/api/manage/spaces/space:one", {
    method,
    headers: authenticated
      ? { Authorization: "Bearer fixture", "Content-Type": "application/json" }
      : {},
    body: body ? JSON.stringify(body) : undefined,
  });
}
async function expectPrivate(response: Response, status: number) {
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response.json();
}
beforeEach(() => {
  fixture = createFirestoreFixture();
  subject = "person:manager";
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: async () => ({
      uid: subject,
      email: "manager@example.org",
      email_verified: true,
    }),
  });
  for (const method of [
    "collection",
    "collectionGroup",
    "runTransaction",
  ] as const) {
    Object.defineProperty(adminDb, method, {
      configurable: true,
      value: fixture.db[method],
    });
  }
  fixture.seed("spacesV2/space:one", spaceRecordFixture());
  fixture.seed("spacesV2/space:one/grants/grant:manager", spaceGrantFixture());
  fixture.seed(
    "organizationsV2/organization:operator",
    organizationRecordFixture({ id: "organization:operator" }),
  );
  fixture.seed(
    "organizationsV2/organization:operator/grants/grant:operator",
    organizationGrantFixture({
      organizationId: "organization:operator",
      subjectId: subject,
    }),
  );
});
afterEach(() => {
  bindings.forEach(([target, key], index) => {
    const descriptor = originals[index];
    if (descriptor) {
      Object.defineProperty(target, key, descriptor);
    } else {
      Reflect.deleteProperty(target, key);
    }
  });
});

describe("Space management and resource listing boundaries", () => {
  it("requires authentication before looking up private Space or resource records", async () => {
    expect(
      await expectPrivate(
        await resources(request("GET", undefined, false)),
        401,
      ),
    ).toEqual({ error: "Unauthorized" });
    expect(
      await expectPrivate(
        await requests(request("GET", undefined, false), context),
        401,
      ),
    ).toEqual({ error: "Unauthorized" });
    for (const handler of [publish, withdraw]) {
      expect(
        await expectPrivate(
          await handler(request("POST", {}, false), context),
          401,
        ),
      ).toEqual({ error: "Unauthorized" });
    }
  });

  it("conceals a Space from a stranger even if the id exists", async () => {
    subject = "stranger";
    for (const handler of [publish, withdraw]) {
      expect(
        await expectPrivate(
          await handler(
            request("POST", {
              expectedRevision: 1,
              reason: "Unauthorized change",
            }),
            context,
          ),
          404,
        ),
      ).toEqual({ error: "Space not found" });
    }
    expect(
      await expectPrivate(await requests(request(), context), 404),
    ).toEqual({ error: "Space not found" });
    expect(fixture.values.get("spacesV2/space:one")?.revision).toBe(1);
    const listed = await expectPrivate(await resources(request()), 200);
    expect(listed.resources).toEqual([]);
    expect(listed.subject).not.toHaveProperty("uid");
  });

  it("exposes only granted resources and deliberate request contact, without subject bindings", async () => {
    fixture.seed(
      "spacesV2/space:other",
      spaceRecordFixture({ id: "space:other", slug: "other" }),
    );
    fixture.seed(
      "spacesV2/space:one/useRequests/request:one",
      spaceRequestFixture({ contact: "Reviewed contact address" }),
    );
    fixture.seed(
      "spacesV2/space:other/useRequests/request:other",
      spaceRequestFixture({
        id: "request:other",
        spaceId: "space:other",
        contact: "Other private contact",
      }),
    );
    const listed = await expectPrivate(await requests(request(), context), 200);
    expect(listed.requests).toEqual([
      expect.objectContaining({
        id: "request:one",
        contact: "Reviewed contact address",
      }),
    ]);
    expect(listed.requests[0]).not.toHaveProperty("requesterId");
    expect(JSON.stringify(listed)).not.toContain("Other private contact");
    const managed = await expectPrivate(await resources(request()), 200);
    expect(managed).toMatchObject({
      schemaVersion: 1,
      subject: { email: "manager@example.org", emailVerified: true },
    });
    expect(managed.resources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "space",
          id: "space:one",
          role: "manager",
        }),
      ]),
    );
    expect(
      managed.resources.some(
        (resource: { id: string }) => resource.id === "space:other",
      ),
    ).toBe(false);
    expect(JSON.stringify(managed)).not.toContain(subject);
  });

  it("honors current operator membership rather than trusting an old Space grant", async () => {
    fixture.values.delete(
      "organizationsV2/organization:operator/grants/grant:operator",
    );
    await expectPrivate(await requests(request(), context), 404);
    await expectPrivate(
      await withdraw(
        request("POST", { expectedRevision: 1, reason: "Withdraw" }),
        context,
      ),
      404,
    );
    expect(fixture.values.get("spacesV2/space:one")?.lifecycle).toBe("active");
  });

  it("rejects malformed mutation commands before changing the saved revision", async () => {
    for (const [handler, message] of [
      [publish, "Invalid Space publish command"],
      [withdraw, "Invalid Space withdrawal command"],
    ] as const) {
      expect(
        await expectPrivate(
          await handler(
            request("POST", { expectedRevision: 0, reason: "" }),
            context,
          ),
          400,
        ),
      ).toEqual({ error: message });
      const malformed = new Request("https://example.org", {
        method: "POST",
        headers: { Authorization: "Bearer fixture" },
        body: "{",
      });
      await expectPrivate(await handler(malformed, context), 400);
    }
    expect(fixture.values.get("spacesV2/space:one")?.revision).toBe(1);
  });

  it("refuses publication without verified place evidence", async () => {
    fixture.seed(
      "spacesV2/space:one",
      spaceRecordFixture({ lifecycle: "draft" }),
    );
    const result = await expectPrivate(
      await publish(
        request("POST", {
          expectedRevision: 1,
          reason: "Publish draft",
          requestId: "publish-attempt",
        }),
        context,
      ),
      422,
    );
    expect(result).toEqual({ error: "Space operation is not allowed" });
    expect(fixture.values.get("spacesV2/space:one")?.lifecycle).toBe("draft");
    expect(fixture.values.get("spacesV2/space:one")?.revision).toBe(1);
  });

  it("rejects stale withdrawal, then persists closure with the current revision", async () => {
    await expectPrivate(
      await withdraw(
        request("POST", {
          expectedRevision: 1,
          reason: "Manager cannot withdraw",
        }),
        context,
      ),
      404,
    );
    expect(fixture.values.get("spacesV2/space:one")?.lifecycle).toBe("active");
    fixture.seed(
      "spacesV2/space:one/grants/grant:manager",
      spaceGrantFixture({ role: "owner" }),
    );
    await expectPrivate(
      await withdraw(
        request("POST", { expectedRevision: 2, reason: "Stale" }),
        context,
      ),
      409,
    );
    expect(fixture.values.get("spacesV2/space:one")?.lifecycle).toBe("active");
    const result = await expectPrivate(
      await withdraw(
        request("POST", {
          expectedRevision: 1,
          reason: "Operator withdrawal",
          requestId: "withdraw-request",
        }),
        context,
      ),
      200,
    );
    expect(result).toMatchObject({
      revision: 2,
      publicImpact: "withdrawn",
      space: { lifecycle: "closed" },
    });
    expect(fixture.values.get("spacesV2/space:one")).toMatchObject({
      lifecycle: "closed",
      revision: 2,
    });
  });

  it("collapses internal read failures to a private controlled error", async () => {
    Object.defineProperty(adminDb, "collectionGroup", {
      configurable: true,
      value: () => {
        throw new Error("private storage detail");
      },
    });
    expect(await expectPrivate(await resources(request()), 500)).toEqual({
      error: "Could not load managed resources",
    });
  });
});
