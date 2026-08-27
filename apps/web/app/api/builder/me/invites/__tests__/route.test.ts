import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyAuth,
  enforce,
  listPendingInvitesForUser,
  getBuilder,
  inviteDocGet,
  projectDocGet,
} = vi.hoisted(() => ({
  verifyAuth: vi.fn(),
  enforce: vi.fn(),
  listPendingInvitesForUser: vi.fn(),
  getBuilder: vi.fn(),
  inviteDocGet: vi.fn(),
  projectDocGet: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/lib/rateLimit", () => ({ enforce }));
vi.mock("@/services/projectInviteService", () => ({
  listPendingInvitesForUser,
}));
vi.mock("@/services/domainService", () => ({ getBuilder }));
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: vi.fn((name: string) => {
      if (name === "project_invites") {
        return { doc: vi.fn(() => ({ get: inviteDocGet })) };
      }
      return {
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            doc: vi.fn(() => ({ get: projectDocGet })),
          })),
        })),
      };
    }),
  },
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
        inviterId: "owner-1",
        role: "lead",
        kind: "co_owner",
        status: "pending",
        inviteToken: "invite-token",
        createdAt: new Date("2026-08-25T12:00:00.000Z"),
      },
    ]);
    inviteDocGet.mockResolvedValue({ data: () => ({ ownerId: "owner-1" }) });
    projectDocGet.mockResolvedValue({
      data: () => ({ title: "Shared project" }),
    });
    getBuilder.mockResolvedValue({ name: "Owner Name", handle: "owner" });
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
});
