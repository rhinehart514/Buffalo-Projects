// oxlint-disable anti-slop/no-module-mocking -- invite tests isolate auth, rate-limit, and persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyAuth,
  enforce,
  ipIdentifier,
  getInviteByToken,
  acceptInvite,
  declineInvite,
  getBuilder,
  collection,
  inviteDocGet,
  projectDocGet,
  loggerError,
} = vi.hoisted(() => ({
  verifyAuth: vi.fn(),
  enforce: vi.fn(),
  ipIdentifier: vi.fn(),
  getInviteByToken: vi.fn(),
  acceptInvite: vi.fn(),
  declineInvite: vi.fn(),
  getBuilder: vi.fn(),
  collection: vi.fn(),
  inviteDocGet: vi.fn(),
  projectDocGet: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/lib/rateLimit", () => ({ enforce, ipIdentifier }));
vi.mock("@/services/projectInviteService", () => ({
  getInviteByToken,
  acceptInvite,
  declineInvite,
}));
vi.mock("@/services/domainService", () => ({ getBuilder }));
vi.mock("@/services/firebaseAdmin", () => ({ adminDb: { collection } }));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import { GET, POST } from "../route";

const params = { params: Promise.resolve({ token: "invite-token" }) };

type InviteActionBody = { action?: string | null } | null;

function requestRaw(method: "GET" | "POST", body?: string): Request {
  const init: RequestInit = { method };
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
  return requestRaw("POST", JSON.stringify(body));
}

const pendingInvite = () => ({
  id: "invite-1",
  projectId: "project-1",
  inviterId: "inviter-1",
  inviteeEmail: "member@example.com",
  role: "co_owner",
  kind: "co_owner",
  status: "pending",
  createdAt: new Date("2026-08-25T12:00:00.000Z"),
});

describe("/api/invites/[token]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ipIdentifier.mockReturnValue("ip:test");
    enforce.mockResolvedValue(null);
    verifyAuth.mockResolvedValue({
      uid: "member-1",
      email: "member@example.com",
    });
    getInviteByToken.mockResolvedValue(pendingInvite());
    acceptInvite.mockResolvedValue({ success: true });
    declineInvite.mockResolvedValue({ success: true });
    getBuilder.mockResolvedValue({ name: "Inviter Name", handle: "inviter" });
    inviteDocGet.mockResolvedValue({
      docs: [
        { data: () => ({ ownerId: "owner-1", inviteToken: "invite-token" }) },
      ],
    });
    projectDocGet.mockResolvedValue({
      data: () => ({ title: "Shared project" }),
    });
    collection.mockImplementation((name: string) => {
      if (name === "project_invites") {
        return {
          where: () => ({ limit: () => ({ get: inviteDocGet }) }),
        };
      }
      return {
        doc: () => ({
          collection: () => ({ doc: () => ({ get: projectDocGet }) }),
        }),
      };
    });
  });

  it("rate-limits public invite details before reading invitation data", async () => {
    const limited = Response.json(
      { error: "Too many requests" },
      { status: 429 },
    );
    enforce.mockResolvedValueOnce(limited);
    const response = await GET(requestRaw("GET"), params);

    expect(response.status).toBe(429);
    expect(getInviteByToken).not.toHaveBeenCalled();
  });

  it("returns only safe pending invite details with private no-store caching", async () => {
    const response = await GET(requestRaw("GET"), params);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const body = await response.json();
    expect(body).toEqual({
      invite: {
        id: "invite-1",
        role: "co_owner",
        kind: "co_owner",
        status: "pending",
        createdAt: "2026-08-25T12:00:00.000Z",
      },
      project: { title: "Shared project" },
      inviter: { name: "Inviter Name" },
    });
    expect(JSON.stringify(body)).not.toContain("invite-token");
    expect(JSON.stringify(body)).not.toContain("member@example.com");
    expect(JSON.stringify(body)).not.toContain("owner-1");
  });

  it("hides expired or unknown invitations and database details", async () => {
    getInviteByToken.mockResolvedValueOnce(null);
    const missing = await GET(requestRaw("GET"), params);
    expect(missing.status).toBe(404);

    getInviteByToken.mockRejectedValueOnce(new Error("database internals"));
    const failed = await GET(requestRaw("GET"), params);
    expect(failed.status).toBe(500);
    expect(await failed.json()).toEqual({ error: "Failed to fetch invite" });
    expect(loggerError).toHaveBeenCalled();
  });

  it("requires authentication before rate limiting invite responses", async () => {
    verifyAuth.mockResolvedValueOnce(null);
    const response = await POST(request({ action: "accept" }), params);

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(enforce).not.toHaveBeenCalled();
  });

  it("validates JSON and action values without touching invitation state", async () => {
    expect((await POST(requestRaw("POST", "not-json"), params)).status).toBe(
      400,
    );
    expect((await POST(request({}), params)).status).toBe(400);
    expect((await POST(request(null), params)).status).toBe(400);
    expect((await POST(request({ action: "retry" }), params)).status).toBe(400);
    expect(getInviteByToken).not.toHaveBeenCalled();
  });

  it("rejects replayed, expired, and mismatched-email invitations", async () => {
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

    getInviteByToken.mockResolvedValueOnce({
      ...pendingInvite(),
      inviteeEmail: "other@example.com",
    });
    const mismatched = await POST(request({ action: "accept" }), params);
    expect(mismatched.status).toBe(403);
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
    expect(acceptInvite).toHaveBeenCalledWith("invite-1", "member-1");

    declineInvite.mockResolvedValueOnce({ success: true });
    const declined = await POST(request({ action: "decline" }), params);
    expect(declined.status).toBe(200);
    expect(await declined.json()).toEqual({
      success: true,
      action: "declined",
    });
    expect(declineInvite).toHaveBeenCalledWith("invite-1");

    acceptInvite.mockResolvedValueOnce({
      success: false,
      error: "Invite has expired",
    });
    const race = await POST(request({ action: "accept" }), params);
    expect(race.status).toBe(400);
    expect(await race.json()).toEqual({ error: "Invite has expired" });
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
