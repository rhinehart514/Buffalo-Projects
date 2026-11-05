import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createOrganizationTeam, teamCommandSchema } from "./team";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "./testFixtures";

import * as rateLimit from "@/lib/http/rateLimit";
import * as emailTransport from "@/services/emailTransport";

const transporter = emailTransport.createSmtpTransport({});
beforeEach(() => {
  vi.spyOn(emailTransport, "createSmtpTransport").mockReturnValue(transporter);
});
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { logger } from "@/utils/logger";

const owner = { uid: "owner", email: "owner@example.org", emailVerified: true };
const colleague = {
  uid: "colleague",
  email: "colleague@example.org",
  emailVerified: true,
};
const id = "organization:mail";
const command = {
  action: "invite",
  email: colleague.email,
  role: "steward",
  expectedRevision: 1,
} as const;

function setup() {
  const fixture = createFirestoreFixture();
  fixture.seed(
    `organizationsV2/${id}`,
    organizationRecordFixture({
      id,
      displayName: "Workshop & Friends",
      revision: 1,
    }),
  );
  fixture.seed(
    `organizationsV2/${id}/grants/owner`,
    organizationGrantFixture({
      id: "owner",
      organizationId: id,
      subjectId: owner.uid,
    }),
  );
  return { fixture, team: createOrganizationTeam(fixture.db) };
}

beforeEach(() => {
  vi.stubEnv("SMTP_USER", "smtp-test@example.org");
  vi.stubEnv("SMTP_PASS", "fake-test-password");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://test.example.org");
  vi.spyOn(transporter, "sendMail").mockResolvedValue({ rejected: [] });
  vi.spyOn(logger, "error").mockImplementation(() => undefined);
  vi.spyOn(logger, "info").mockImplementation(() => undefined);
  vi.spyOn(logger, "warn").mockImplementation(() => undefined);
  vi.spyOn(rateLimit, "checkRateLimit").mockResolvedValue({
    allowed: true,
    limit: 10,
    remaining: 9,
    resetEpochMs: Date.now() + 3600000,
    retryAfterSeconds: 0,
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("organization invitation delivery", () => {
  it("sends the link after commit, with inviter, organization, editor role, email and seven-day expiry", async () => {
    const { team, fixture } = setup();
    let committed = false;
    const runTransaction = fixture.db.runTransaction.bind(fixture.db);
    vi.spyOn(fixture.db, "runTransaction").mockImplementation(
      async (operation) => {
        const result = await runTransaction(operation);
        committed = true;
        return result;
      },
    );
    vi.mocked(transporter.sendMail).mockResolvedValue({
      get rejected() {
        expect(committed).toBe(true);
        return [];
      },
    });
    const result = await team.mutate(id, owner, command);
    expect(result.emailDelivery).toBe("sent");
    expect(transporter.sendMail).toHaveBeenCalledOnce();
    const link = `https://test.example.org/manage/organizations/organization%3Amail/invitation?invitation=${result.invitation!.id}#${result.token}`;
    expect(transporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: colleague.email,
        text: expect.stringContaining(link),
        html: expect.stringContaining("Workshop &amp; Friends"),
      }),
    );
    const message = vi.mocked(transporter.sendMail).mock.calls[0]![0];
    expect(message).toMatchObject({
      text: expect.stringContaining(owner.email),
    });
    expect(message).toMatchObject({
      text: expect.stringContaining("Your access: Editor."),
    });
    expect(message).toMatchObject({
      text: expect.stringContaining(`Sign in with ${colleague.email}`),
    });
    expect(message).toMatchObject({
      text: expect.stringContaining("expires in 7 days"),
    });
    expect(
      Date.parse(result.invitation!.expiresAt) -
        Date.parse(result.invitation!.createdAt),
    ).toBe(7 * 86400000);
    expect(result.invitation).not.toHaveProperty("tokenHash");
    expect(fixture.created[0]!.data["tokenHash"]).toBe(
      createHash("sha256").update(result.token!).digest("hex"),
    );
    expect(JSON.stringify([...fixture.values])).not.toContain(result.token);
    expect(
      JSON.stringify([
        vi.mocked(logger.error).mock.calls,
        vi.mocked(logger.info).mock.calls,
        vi.mocked(logger.warn).mock.calls,
      ]),
    ).not.toContain(result.token);
  });

  it.each(["owner", "viewer"] as const)(
    "uses the plain %s role in the email",
    async (role) => {
      const { team } = setup();
      await team.mutate(id, owner, { ...command, role });
      expect(transporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          text: expect.stringContaining(
            `Your access: ${role === "owner" ? "Owner" : "Viewer"}.`,
          ),
        }),
      );
    },
  );

  it("keeps the invitation and copy token when SMTP fails, without logging provider content", async () => {
    const { team, fixture } = setup();
    vi.mocked(transporter.sendMail).mockImplementation((message) => {
      throw new Error(JSON.stringify(message));
    });
    const result = await team.mutate(id, owner, command);
    expect(result.emailDelivery).toBe("failed");
    expect(result.token).toHaveLength(43);
    expect(
      fixture.values.get(
        `organizationsV2/${id}/invitations/${result.invitation!.id}`,
      ),
    ).toMatchObject({ state: "pending" });
    expect(logger.error).toHaveBeenCalledWith(
      "Organization invitation email failed",
      { organizationId: id, invitationId: result.invitation!.id },
    );
    expect(JSON.stringify(vi.mocked(logger.error).mock.calls)).not.toContain(
      result.token,
    );
    expect(JSON.stringify(vi.mocked(logger.error).mock.calls)).not.toContain(
      colleague.email,
    );
  });

  it("reports a rejected SMTP recipient as failed even when sendMail resolves", async () => {
    vi.mocked(transporter.sendMail).mockResolvedValue({
      rejected: [colleague.email],
    });
    expect((await setup().team.mutate(id, owner, command)).emailDelivery).toBe(
      "failed",
    );
  });

  it.each(["SMTP_USER", "SMTP_PASS"])(
    "succeeds without sending when %s is missing",
    async (variable) => {
      vi.stubEnv(variable, "");
      const { team } = setup();
      const result = await team.mutate(id, owner, command);
      expect(result.emailDelivery).toBe("not_configured");
      expect(result.invitation?.state).toBe("pending");
      expect(transporter.sendMail).not.toHaveBeenCalled();
    },
  );

  it("never sends for a failed commit", async () => {
    const { team, fixture } = setup();
    vi.spyOn(fixture.db, "runTransaction").mockRejectedValue(
      new Error("Commit failed"),
    );
    await expect(team.mutate(id, owner, command)).rejects.toThrow(
      "Commit failed",
    );
    expect(transporter.sendMail).not.toHaveBeenCalled();
  });

  it("sends once when Firestore retries the transaction callback", async () => {
    const { team, fixture } = setup();
    const saved = new Map(fixture.values);
    const runTransaction = fixture.db.runTransaction.bind(fixture.db);
    vi.spyOn(fixture.db, "runTransaction").mockImplementation(
      async (operation) => {
        await runTransaction(operation);
        expect(transporter.sendMail).not.toHaveBeenCalled();
        fixture.values.clear();
        for (const [path, value] of saved) {
          fixture.seed(path, value);
        }
        return runTransaction(operation);
      },
    );
    await team.mutate(id, owner, command);
    expect(transporter.sendMail).toHaveBeenCalledOnce();
  });
});

describe("organization invitation resend", () => {
  it.each(["sent", "failed", "not_configured"] as const)(
    "replaces the pending invitation atomically when delivery is %s",
    async (delivery) => {
      const { team, fixture } = setup();
      const first = await team.mutate(id, owner, command);
      vi.mocked(transporter.sendMail).mockClear();
      if (delivery === "failed") {
        vi.mocked(transporter.sendMail).mockRejectedValue(new Error("Offline"));
      }
      if (delivery === "not_configured") {
        vi.stubEnv("SMTP_PASS", "");
      }
      const runTransaction = vi.spyOn(fixture.db, "runTransaction");
      const next = await team.mutate(id, owner, {
        action: "resend-invitation",
        invitationId: first.invitation!.id,
        expectedRevision: 2,
      });
      expect(runTransaction).toHaveBeenCalledOnce();
      expect(next.emailDelivery).toBe(delivery);
      expect(next.invitation?.id).not.toBe(first.invitation?.id);
      expect(next.token).not.toBe(first.token);
      expect(next.invitation).toMatchObject({
        invitedAddress: colleague.email,
        intendedRole: "steward",
        state: "pending",
      });
      const invites = (await team.read(id, owner)).invitations;
      expect(invites.filter((i) => i.state === "pending")).toHaveLength(1);
      expect(invites.find((i) => i.id === first.invitation!.id)?.state).toBe(
        "revoked",
      );
      expect((await team.read(id, owner)).organization.revision).toBe(3);
      await expect(
        team.invitation(
          id,
          first.invitation!.id,
          first.token!,
          colleague,
          true,
        ),
      ).rejects.toMatchObject({ status: 410 });
      await expect(
        team.invitation(id, next.invitation!.id, next.token!, colleague, true),
      ).resolves.toMatchObject({ accepted: true });
    },
  );

  it.each(["revoked", "accepted", "expired", "missing"])(
    "rejects resend of a %s invitation without sending or writing",
    async (state) => {
      const { team, fixture } = setup();
      const first = await team.mutate(id, owner, command);
      const path = `organizationsV2/${id}/invitations/${first.invitation!.id}`;
      if (state === "missing") {
        fixture.values.delete(path);
      } else {
        fixture.seed(path, {
          ...fixture.values.get(path),
          ...(state === "expired"
            ? { expiresAt: "2020-01-01T00:00:00.000Z" }
            : {
                state,
                acceptedSubjectId: state === "accepted" ? colleague.uid : null,
              }),
        });
      }
      const writes = fixture.updated.length;
      vi.mocked(transporter.sendMail).mockClear();
      await expect(
        team.mutate(id, owner, {
          action: "resend-invitation",
          invitationId: first.invitation!.id,
          expectedRevision: 2,
        }),
      ).rejects.toMatchObject({ status: state === "missing" ? 404 : 409 });
      expect(fixture.updated).toHaveLength(writes);
      expect(transporter.sendMail).not.toHaveBeenCalled();
    },
  );

  it("preserves owner-only, verified-email, self-invite, duplicate and revision checks", async () => {
    const { team, fixture } = setup();
    await expect(
      team.mutate(id, owner, { ...command, email: "OWNER@EXAMPLE.ORG" }),
    ).rejects.toMatchObject({ status: 400 });
    const first = await team.mutate(id, owner, command);
    vi.mocked(transporter.sendMail).mockClear();
    const resend = {
      action: "resend-invitation",
      invitationId: first.invitation!.id,
      expectedRevision: 2,
    } as const;
    await expect(
      team.mutate(id, owner, {
        ...command,
        email: "COLLEAGUE@EXAMPLE.ORG",
        expectedRevision: 2,
      }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      team.mutate(id, { ...owner, emailVerified: false }, resend),
    ).rejects.toMatchObject({ status: 403 });
    fixture.seed(
      `organizationsV2/${id}/grants/editor`,
      organizationGrantFixture({
        id: "editor",
        organizationId: id,
        subjectId: colleague.uid,
        role: "steward",
      }),
    );
    await expect(team.mutate(id, colleague, resend)).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      team.mutate(id, owner, { ...resend, expectedRevision: 1 }),
    ).rejects.toMatchObject({ status: 409 });
    expect(transporter.sendMail).not.toHaveBeenCalled();
    expect(
      fixture.values.get(
        `organizationsV2/${id}/invitations/${first.invitation!.id}`,
      )?.["state"],
    ).toBe("pending");
  });

  it.each([false, true])(
    "does not rotate or send when rate limiting denies the operation (unavailable: %s)",
    async (unavailable) => {
      const { team, fixture } = setup();
      const first = await team.mutate(id, owner, command);
      vi.mocked(transporter.sendMail).mockClear();
      vi.mocked(rateLimit.checkRateLimit).mockResolvedValue({
        allowed: false,
        limit: 10,
        remaining: 0,
        resetEpochMs: Date.now() + 3600000,
        retryAfterSeconds: 3600,
        unavailable,
      });
      await expect(
        team.mutate(id, owner, {
          action: "resend-invitation",
          invitationId: first.invitation!.id,
          expectedRevision: 2,
        }),
      ).rejects.toMatchObject({ status: unavailable ? 503 : 429 });
      expect(rateLimit.checkRateLimit).toHaveBeenLastCalledWith(
        "api.organization-invite",
        `${owner.uid}:${id}`,
      );
      expect(
        fixture.values.get(
          `organizationsV2/${id}/invitations/${first.invitation!.id}`,
        )?.["state"],
      ).toBe("pending");
      expect(transporter.sendMail).not.toHaveBeenCalled();
    },
  );

  it("validates resend IDs and prevents clients from changing the recipient or role", () => {
    for (const extra of [
      { invitationId: "nested/path" },
      { email: "different@example.org" },
      { role: "owner" },
    ]) {
      expect(
        teamCommandSchema.safeParse({
          action: "resend-invitation",
          invitationId: "pending",
          expectedRevision: 1,
          ...extra,
        }).success,
      ).toBe(false);
    }
  });
});
