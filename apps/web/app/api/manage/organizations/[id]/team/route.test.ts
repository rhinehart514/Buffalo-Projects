import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as shared from "../../_shared";
import { POST } from "./route";

import * as rateLimit from "@/lib/rateLimit";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizations/testFixtures";
import * as emailTransport from "@/services/emailTransport";

const transporter = emailTransport.createSmtpTransport({});
beforeEach(() => {
  vi.spyOn(emailTransport, "createSmtpTransport").mockReturnValue(transporter);
});
import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { logger } from "@/utils/logger";

const collectionDescriptor = Object.getOwnPropertyDescriptor(
  adminDb,
  "collection",
);
const transactionDescriptor = Object.getOwnPropertyDescriptor(
  adminDb,
  "runTransaction",
);
const owner = { uid: "owner", email: "owner@example.org", emailVerified: true };
const context = { params: Promise.resolve({ id: "organization:one" }) };
const invite = {
  action: "invite",
  email: "colleague@example.org",
  role: "viewer",
  expectedRevision: 1,
};
const request = (body: {
  action: string;
  expectedRevision: number;
  email?: string;
  role?: string;
  invitationId?: string;
}) =>
  new Request(
    "https://test.example.org/api/manage/organizations/organization:one/team",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );

beforeEach(() => {
  const fixture = createFirestoreFixture();
  fixture.seed(
    "organizationsV2/organization:one",
    organizationRecordFixture({ revision: 1 }),
  );
  fixture.seed(
    "organizationsV2/organization:one/grants/owner",
    organizationGrantFixture({ subjectId: owner.uid }),
  );
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: vi.fn(fixture.db.collection),
  });
  Object.defineProperty(adminDb, "runTransaction", {
    configurable: true,
    value: vi.fn(fixture.db.runTransaction),
  });
  vi.spyOn(shared, "authenticateOrganizationSubject").mockResolvedValue(owner);
  vi.spyOn(rateLimit, "checkRateLimit").mockResolvedValue({
    allowed: true,
    limit: 10,
    remaining: 9,
    resetEpochMs: Date.now() + 3600000,
    retryAfterSeconds: 0,
  });
  vi.spyOn(transporter, "sendMail").mockResolvedValue({ rejected: [] });
  vi.spyOn(logger, "error").mockImplementation(() => undefined);
  vi.stubEnv("SMTP_USER", "smtp-test@example.org");
  vi.stubEnv("SMTP_PASS", "fake-test-password");
});
afterEach(() => {
  for (const [key, descriptor] of [
    ["collection", collectionDescriptor],
    ["runTransaction", transactionDescriptor],
  ] as const) {
    if (descriptor) {
      Object.defineProperty(adminDb, key, descriptor);
    } else {
      Reflect.deleteProperty(adminDb, key);
    }
  }
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("organization team invitation route", () => {
  it.each(["sent", "failed", "not_configured"] as const)(
    "returns a private successful invite with delivery %s",
    async (delivery) => {
      if (delivery === "failed") {
        vi.mocked(transporter.sendMail).mockRejectedValue(new Error("Offline"));
      }
      if (delivery === "not_configured") {
        vi.stubEnv("SMTP_USER", "");
      }
      const response = await POST(request(invite), context);
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      const body = await response.json();
      expect(body).toMatchObject({
        ok: true,
        revision: 2,
        emailDelivery: delivery,
        token: expect.stringMatching(/^[a-zA-Z0-9_-]{43}$/),
        invitation: { invitedAddress: invite.email },
      });
      expect(body.invitation).not.toHaveProperty("tokenHash");
      const resent = await POST(
        request({
          action: "resend-invitation",
          invitationId: body.invitation.id,
          expectedRevision: 2,
        }),
        context,
      );
      expect(resent.status).toBe(200);
      const replacement = await resent.json();
      expect(replacement).toMatchObject({
        ok: true,
        revision: 3,
        emailDelivery: delivery,
      });
      expect(replacement.invitation.id).not.toBe(body.invitation.id);
      expect(replacement.token).not.toBe(body.token);
    },
  );

  it("returns 429 without sending when the invitation budget is exhausted", async () => {
    vi.mocked(rateLimit.checkRateLimit).mockResolvedValue({
      allowed: false,
      limit: 10,
      remaining: 0,
      resetEpochMs: Date.now() + 3600000,
      retryAfterSeconds: 3600,
    });
    const response = await POST(request(invite), context);
    expect(response.status).toBe(429);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(transporter.sendMail).not.toHaveBeenCalled();
  });

  it("requires authentication, a verified email and organization ownership", async () => {
    for (const [subject, status] of [
      [null, 401],
      [{ ...owner, emailVerified: false }, 403],
      [{ ...owner, uid: "unrelated" }, 404],
    ] as const) {
      vi.mocked(shared.authenticateOrganizationSubject).mockResolvedValue(
        subject,
      );
      expect((await POST(request(invite), context)).status).toBe(status);
      expect(
        (
          await POST(
            request({
              action: "resend-invitation",
              invitationId: "pending",
              expectedRevision: 1,
            }),
            context,
          )
        ).status,
      ).toBe(status);
    }
    expect(transporter.sendMail).not.toHaveBeenCalled();
  });

  it("rejects malformed resend commands before calling the team service", async () => {
    const response = await POST(
      request({
        action: "resend-invitation",
        invitationId: "nested/path",
        expectedRevision: 1,
      }),
      context,
    );
    expect(response.status).toBe(400);
    expect(adminDb.runTransaction).not.toHaveBeenCalled();
    expect(transporter.sendMail).not.toHaveBeenCalled();
  });
});
