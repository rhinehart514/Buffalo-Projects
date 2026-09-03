// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates owner authentication, rate limiting, invitation persistence, and logging boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyAuth,
  enforce,
  listPendingInvitesForUser,
  resolvePendingInviteView,
} = vi.hoisted(() => ({
  verifyAuth: vi.fn(),
  enforce: vi.fn(),
  listPendingInvitesForUser: vi.fn(),
  resolvePendingInviteView: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/lib/rateLimit", () => ({ enforce }));
vi.mock("@/services/projectInviteService", () => ({
  listPendingInvitesForUser,
  resolvePendingInviteView,
}));
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));

import { GET } from "../route";

describe("GET /api/builder/me/invites", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAuth.mockResolvedValue({
      uid: "member-1",
      email: "member@example.com",
    });
    enforce.mockResolvedValue(null);
    listPendingInvitesForUser.mockResolvedValue([
      {
        id: "invite-1",
        projectId: "project-1",
        ownerId: "owner-1",
        inviterId: "owner-1",
        role: "lead",
        kind: "co_owner",
        status: "pending",
        inviteToken: "invite-token",
        createdAt: new Date("2026-08-25T12:00:00.000Z"),
      },
    ]);
    resolvePendingInviteView.mockResolvedValue({
      project: {
        id: "project-1",
        title: "Shared project",
        description: "",
      },
      inviter: { name: "Owner Name" },
    });
  });

  it("includes the authority kind before acceptance", async () => {
    const response = await GET(
      new Request("http://localhost/api/builder/me/invites"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      invites: [
        expect.objectContaining({
          id: "invite-1",
          role: "lead",
          kind: "co_owner",
          projectTitle: "Shared project",
        }),
      ],
    });
  });

  it("filters an invite whose owner or delegated inviter lost authority", async () => {
    resolvePendingInviteView.mockResolvedValueOnce(null);

    const response = await GET(
      new Request("http://localhost/api/builder/me/invites"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ invites: [] });
  });
});
