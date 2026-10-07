import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { transporter } from "@/services/emailTransport";
import {
  organizationGrantFixture,
  organizationRecordFixture,
  ORGANIZATION_ACTOR,
} from "@/organizations/testFixtures";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import { POST as INVITATION } from "./invitation/route";
import { GET as TEAM, POST as CHANGE_TEAM } from "./team/route";
import { GET as OFFERINGS, POST as CHANGE_OFFERING } from "./offerings/route";

const authDescriptor = Object.getOwnPropertyDescriptor(
  adminAuth,
  "verifyIdToken",
);
const userDescriptor = Object.getOwnPropertyDescriptor(adminAuth, "getUser");
const collectionDescriptor = Object.getOwnPropertyDescriptor(
  adminDb,
  "collection",
);
const transactionDescriptor = Object.getOwnPropertyDescriptor(
  adminDb,
  "runTransaction",
);
const verify = vi.fn();
const context = () => ({ params: Promise.resolve({ id: "organization:one" }) });
const request = (
  body?: Record<string, string | number | boolean>,
  authenticated = true,
) =>
  new Request("https://example.org/api/manage/organizations/organization:one", {
    method: body ? "POST" : "GET",
    headers: authenticated
      ? { Authorization: "Bearer token", "Content-Type": "application/json" }
      : {},
    body: body ? JSON.stringify(body) : undefined,
  });

beforeEach(() => {
  vi.spyOn(transporter, "sendMail").mockResolvedValue({ rejected: [] });
  const fixture = createFirestoreFixture();
  fixture.seed("organizationsV2/organization:one", organizationRecordFixture());
  fixture.seed(
    "organizationsV2/organization:one/grants/grant:operator",
    organizationGrantFixture({ role: "viewer" }),
  );
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: verify,
  });
  Object.defineProperty(adminAuth, "getUser", {
    configurable: true,
    value: vi.fn().mockResolvedValue({
      displayName: "A member",
      email: "private@example.org",
    }),
  });
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: fixture.db.collection,
  });
  Object.defineProperty(adminDb, "runTransaction", {
    configurable: true,
    value: fixture.db.runTransaction,
  });
  verify.mockResolvedValue({
    uid: ORGANIZATION_ACTOR,
    email: "viewer@example.org",
    email_verified: true,
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  for (const [target, key, descriptor] of [
    [adminAuth, "verifyIdToken", authDescriptor],
    [adminAuth, "getUser", userDescriptor],
    [adminDb, "collection", collectionDescriptor],
    [adminDb, "runTransaction", transactionDescriptor],
  ] as const) {
    if (descriptor) {
      Object.defineProperty(target, key, descriptor);
    } else {
      Reflect.deleteProperty(target, key);
    }
  }
});

describe("Organization member API boundaries", () => {
  it("requires credentials for every member read and mutation", async () => {
    for (const handler of [
      TEAM,
      CHANGE_TEAM,
      OFFERINGS,
      CHANGE_OFFERING,
      INVITATION,
    ]) {
      expect((await handler(request(undefined, false), context())).status).toBe(
        401,
      );
    }
  });
  it("allows a viewer to read offerings and team without disclosing account emails", async () => {
    const team = await TEAM(request(), context());
    expect(team.status).toBe(200);
    const body = await team.text();
    expect(body).toContain("A member");
    expect(body).not.toContain("private@example.org");
    expect(team.headers.get("cache-control")).toBe("private, no-store");
    const offerings = await OFFERINGS(request(), context());
    expect(offerings.status).toBe(200);
    await expect(offerings.json()).resolves.toEqual({ offerings: [] });
  });
  it("rejects malformed commands before any membership or offering write", async () => {
    for (const handler of [CHANGE_TEAM, CHANGE_OFFERING, INVITATION]) {
      expect(
        (await handler(request({ unexpected: true }), context())).status,
      ).toBe(400);
    }
  });
  it("conceals missing organizations and invalid invitations", async () => {
    const missing = { params: Promise.resolve({ id: "organization:missing" }) };
    expect((await TEAM(request(), missing)).status).toBe(404);
    expect((await OFFERINGS(request(), missing)).status).toBe(404);
    expect(
      (
        await INVITATION(
          request({ invitationId: "missing", token: "invalid", accept: true }),
          context(),
        )
      ).status,
    ).toBe(404);
  });
  it("requires a verified email before using an invitation or changing access", async () => {
    verify.mockResolvedValue({
      uid: ORGANIZATION_ACTOR,
      email: "viewer@example.org",
      email_verified: false,
    });
    expect((await TEAM(request(), context())).status).toBe(403);
    expect(
      (
        await CHANGE_TEAM(
          request({ action: "remove", grantId: "other", expectedRevision: 0 }),
          context(),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await INVITATION(
          request({ invitationId: "pending", token: "invalid", accept: true }),
          context(),
        )
      ).status,
    ).toBe(403);
  });
});
