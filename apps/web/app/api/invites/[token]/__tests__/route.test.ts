// oxlint-disable anti-slop/no-module-mocking -- invite tests isolate auth, rate-limit, and persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyBuilderSubject,
  enforce,
  getInviteByToken,
  acceptInvite,
  declineInvite,
  loggerError,
} = vi.hoisted(() => ({
  verifyBuilderSubject: vi.fn(),
  enforce: vi.fn(),
  getInviteByToken: vi.fn(),
  acceptInvite: vi.fn(),
  declineInvite: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("@/builders/requestAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/lib/http/rateLimit", () => ({ enforce }));
vi.mock("@/projects/invites", () => ({
  getInviteByToken,
  acceptInvite,
  declineInvite,
}));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import { POST } from "../route";

const params = { params: Promise.resolve({ token: "invite-token" }) };

type InviteActionBody = { action?: string | null } | null;

function requestRaw(body?: string): Request {
  const init: RequestInit = { method: "POST" };
  if (body !== undefined) {
    init.headers = { "content-type": "application/json" };
    init.body = body;
  }
  return new Request(
    "https://buffaloprojects.com/api/invites/invite-token",
    init,
  );
}

function request(body: InviteActionBody): Request {
  return requestRaw(JSON.stringify(body));
}

const pendingInvite = () => ({
  id: "invite-1",
  projectId: "project-1",
  ownerId: "owner-1",
  inviterId: "inviter-1",
  role: "co_owner",
  kind: "co_owner",
  status: "pending",
  createdAt: new Date("2026-08-25T12:00:00.000Z"),
});

describe("/api/invites/[token]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforce.mockResolvedValue(null);
    verifyBuilderSubject.mockResolvedValue({
      uid: "member-1",
      email: "member@example.com",
      emailVerified: true,
    });
    getInviteByToken.mockResolvedValue(pendingInvite());
    acceptInvite.mockResolvedValue({ success: true });
    declineInvite.mockResolvedValue({ success: true });
  });

  it("requires authentication before rate limiting invite responses", async () => {
    verifyBuilderSubject.mockResolvedValue(null);
    const response = await POST(request({ action: "accept" }), params);

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(enforce).not.toHaveBeenCalled();
  });

  it("routes a signed-in user without a Builder profile to account setup", async () => {
    verifyBuilderSubject.mockImplementation(
      async (_request: Request, options?: { requireBuilder?: boolean }) =>
        options?.requireBuilder ? null : { uid: "new-1", email: null },
    );
    const response = await POST(request({ action: "accept" }), params);

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      code: "profile_required",
    });
    expect(acceptInvite).not.toHaveBeenCalled();
    expect(enforce).not.toHaveBeenCalled();
  });

  it("validates JSON and action values without touching invitation state", async () => {
    expect((await POST(requestRaw("not-json"), params)).status).toBe(400);
    expect((await POST(request({}), params)).status).toBe(400);
    expect((await POST(request(null), params)).status).toBe(400);
    expect((await POST(request({ action: "retry" }), params)).status).toBe(400);
    expect(getInviteByToken).not.toHaveBeenCalled();
  });

  it("rejects replayed and expired invitations", async () => {
    getInviteByToken.mockResolvedValueOnce({
      ...pendingInvite(),
      status: "accepted",
    });
    const replay = await POST(request({ action: "accept" }), params);
    expect(replay.status).toBe(400);
    expect(acceptInvite).not.toHaveBeenCalled();

    getInviteByToken.mockResolvedValueOnce({
      ...pendingInvite(),
      status: "expired",
    });
    const expired = await POST(request({ action: "accept" }), params);
    expect(expired.status).toBe(400);
    expect(acceptInvite).not.toHaveBeenCalled();
  });

  it("accepts and declines pending invitations, including service-level expiry races", async () => {
    const accepted = await POST(request({ action: "accept" }), params);
    expect(accepted.status).toBe(200);
    expect(accepted.headers.get("cache-control")).toBe("private, no-store");
    expect(await accepted.json()).toEqual({
      success: true,
      action: "accepted",
    });
    expect(acceptInvite).toHaveBeenCalledWith(
      "invite-1",
      "member-1",
      "owner-1",
      "member@example.com",
    );

    declineInvite.mockResolvedValueOnce({ success: true });
    const declined = await POST(request({ action: "decline" }), params);
    expect(declined.status).toBe(200);
    expect(await declined.json()).toEqual({
      success: true,
      action: "declined",
    });
    expect(declineInvite).toHaveBeenCalledWith("invite-1", "owner-1");

    acceptInvite.mockResolvedValueOnce({
      success: false,
      error: "Invite has expired",
    });
    const race = await POST(request({ action: "accept" }), params);
    expect(race.status).toBe(400);
    expect(await race.json()).toEqual({ error: "Invite has expired" });
  });

  it("hands the service only a verified email, and answers a mismatch with 403", async () => {
    verifyBuilderSubject.mockResolvedValue({
      uid: "member-1",
      email: "member@example.com",
      emailVerified: false,
    });
    await POST(request({ action: "accept" }), params);
    expect(acceptInvite).toHaveBeenLastCalledWith(
      "invite-1",
      "member-1",
      "owner-1",
      null,
    );

    acceptInvite.mockResolvedValueOnce({
      success: false,
      error: "This co-owner invite was made for a different email address",
      code: "invite_email_mismatch",
    });
    const refused = await POST(request({ action: "accept" }), params);
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({
      error: "This co-owner invite was made for a different email address",
      code: "invite_email_mismatch",
    });
  });

  it("maps invitation persistence failures to safe responses", async () => {
    acceptInvite.mockRejectedValueOnce(new Error("database internals"));
    const response = await POST(request({ action: "accept" }), params);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Failed to process invite response",
    });
    expect(loggerError).toHaveBeenCalled();
  });
});
