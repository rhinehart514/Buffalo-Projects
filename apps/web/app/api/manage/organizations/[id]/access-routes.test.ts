import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as emailTransport from "@/services/emailTransport";

const transporter = emailTransport.createSmtpTransport({});
beforeEach(() => {
  vi.spyOn(emailTransport, "createSmtpTransport").mockReturnValue(transporter);
});
import {
  organizationGrantFixture,
  organizationRecordFixture,
  ORGANIZATION_ACTOR,
} from "@/organizations/testFixtures";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import { GET as WORKSPACE, PATCH } from "./route";
import { POST as ACTIVATE } from "./activate/route";
import { POST as PUBLISH } from "./publish/route";
import { POST as WITHDRAW } from "./withdraw/route";
import {
  GET as SOURCES,
  POST as CONNECT_SOURCE,
  DELETE as DISCONNECT_SOURCE,
} from "./sources/route";
import {
  GET as EVENT_SOURCES,
  POST as SUBMIT_EVENT_SOURCE,
} from "./event-sources/route";
import { POST as PREVIEW_EVENT_SOURCE } from "./event-sources/preview/route";
import { GET as EMBED, PUT as CHANGE_EMBED } from "./embed/route";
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
let fixture: ReturnType<typeof createFirestoreFixture>;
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
  fixture = createFirestoreFixture();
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
    expect((await TEAM(request(), context())).status).toBe(200);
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

describe("verified email across organization mutations", () => {
  const writes = [
    ["PATCH", PATCH],
    ["activate", ACTIVATE],
    ["publish", PUBLISH],
    ["withdraw", WITHDRAW],
    ["sources POST", CONNECT_SOURCE],
    ["sources DELETE", DISCONNECT_SOURCE],
    ["event sources", SUBMIT_EVENT_SOURCE],
    ["event source preview", PREVIEW_EVENT_SOURCE],
    ["embed PUT", CHANGE_EMBED],
  ] as const;
  it.each(writes)("requires authentication for %s", async (_name, handler) => {
    expect((await handler(request(undefined, false), context())).status).toBe(
      401,
    );
  });
  it.each(writes)(
    "rejects an unverified writer before any mutation for %s",
    async (_name, handler) => {
      fixture.seed(
        "organizationsV2/organization:one/grants/grant:operator",
        organizationGrantFixture(),
      );
      const before = [...fixture.values.entries()];
      for (const account of [
        { email: "owner@example.org", email_verified: false },
        { email_verified: true },
      ]) {
        verify.mockResolvedValue({ uid: ORGANIZATION_ACTOR, ...account });
        const response = await handler(
          request({ unexpected: true }),
          context(),
        );
        expect(response.status).toBe(403);
        expect(response.headers.get("cache-control")).toBe("private, no-store");
        expect(await response.json()).toMatchObject({
          error: expect.stringContaining("Verify your email"),
        });
        expect([...fixture.values.entries()]).toEqual(before);
      }
    },
  );
  it("keeps workspace, offerings, source, event-source and embed reads available without verified email", async () => {
    fixture.seed(
      "organizationsV2/organization:one/grants/grant:operator",
      organizationGrantFixture(),
    );
    verify.mockResolvedValue({
      uid: ORGANIZATION_ACTOR,
      email: "owner@example.org",
      email_verified: false,
    });
    for (const handler of [
      WORKSPACE,
      OFFERINGS,
      SOURCES,
      EVENT_SOURCES,
      EMBED,
    ]) {
      expect((await handler(request(), context())).status).toBe(200);
    }
    const team = await TEAM(request(), context());
    expect(team.status).toBe(200);
    expect(await team.json()).toMatchObject({
      canManage: false,
      invitations: [],
    });
  });
  it("uses the same email gate for offering mutations", async () => {
    verify.mockResolvedValue({
      uid: ORGANIZATION_ACTOR,
      email: "viewer@example.org",
      email_verified: false,
    });
    const response = await CHANGE_OFFERING(
      request({ action: "publish", id: "offering", expectedRevision: 1 }),
      context(),
    );
    expect(response.status).toBe(403);
  });
});
