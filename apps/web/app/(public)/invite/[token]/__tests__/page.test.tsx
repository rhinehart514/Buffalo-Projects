import { isValidElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getInviteByToken, resolvePendingInviteView } = vi.hoisted(() => ({
  getInviteByToken: vi.fn(async () => ({
    id: "invite-secret-id",
    projectId: "project-1",
    ownerId: "owner-firebase-uid",
    inviterId: "owner-firebase-uid",
    inviteeEmail: "private@example.com",
    inviteToken: "opaque-url-token",
    role: "developer" as const,
    kind: "co_owner" as const,
    status: "pending" as const,
    createdAt: new Date("2026-08-01T00:00:00.000Z"),
  })),
  resolvePendingInviteView: vi.fn(),
}));

vi.mock("@/services/projectInviteService", () => ({
  getInviteByToken,
  resolvePendingInviteView,
}));

vi.mock("../screen", () => ({
  InviteScreen: () => null,
}));

import InvitePage from "../page";

describe("public Project invite page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getInviteByToken.mockResolvedValue({
      id: "invite-secret-id",
      projectId: "project-1",
      ownerId: "owner-firebase-uid",
      inviterId: "owner-firebase-uid",
      inviteeEmail: "private@example.com",
      inviteToken: "opaque-url-token",
      role: "developer",
      kind: "co_owner",
      status: "pending",
      createdAt: new Date("2026-08-01T00:00:00.000Z"),
    });
    resolvePendingInviteView.mockResolvedValue({
      project: {
        id: "project-1",
        title: "Shared Project",
        description: "A private Project invitation.",
      },
      inviter: {
        name: "Jordan Builder",
        avatarUrl: "https://example.com/jordan.png",
      },
    });
  });

  it("passes only the client fields needed to render the invite", async () => {
    const element = await InvitePage({
      params: Promise.resolve({ token: "opaque-url-token" }),
    });

    expect(isValidElement(element)).toBe(true);
    if (!isValidElement(element)) {
      return;
    }
    const props = element.props as Record<string, unknown>;

    expect(props["token"]).toBe("opaque-url-token");
    expect(props["invite"]).toEqual({
      role: "developer",
      kind: "co_owner",
    });
    expect(props["inviter"]).toEqual({
      name: "Jordan Builder",
      avatarUrl: "https://example.com/jordan.png",
    });
    expect(props["project"]).toEqual({
      id: "project-1",
      title: "Shared Project",
      description: "A private Project invitation.",
    });

    expect(props["invite"]).not.toHaveProperty("inviterId");
    expect(props["invite"]).not.toHaveProperty("inviteeEmail");
    expect(props["invite"]).not.toHaveProperty("inviteToken");
    expect(props["inviter"]).not.toHaveProperty("uid");
  });

  it("does not advertise an invite after the owner is suspended", async () => {
    resolvePendingInviteView.mockResolvedValueOnce(null);

    const element = await InvitePage({
      params: Promise.resolve({ token: "disabled-owner-token" }),
    });

    expect(isValidElement(element)).toBe(true);
    if (isValidElement(element)) {
      expect(element.props).not.toHaveProperty("invite");
    }
  });

  it("does not advertise a delegated invite after its co-owner is removed", async () => {
    resolvePendingInviteView.mockResolvedValueOnce(null);

    const element = await InvitePage({
      params: Promise.resolve({ token: "removed-co-owner-token" }),
    });

    expect(isValidElement(element)).toBe(true);
    if (isValidElement(element)) {
      expect(element.props).not.toHaveProperty("invite");
    }
  });
});
