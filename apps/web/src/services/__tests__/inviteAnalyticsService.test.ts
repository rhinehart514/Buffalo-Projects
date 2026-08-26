// oxlint-disable anti-slop/no-module-mocking -- isolate invite analytics persistence and non-blocking failure behavior.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAdd, mockInfo, mockError } = vi.hoisted(() => ({
  mockAdd: vi.fn(async () => ({ id: "invite-event-1" })),
  mockInfo: vi.fn(),
  mockError: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => "SERVER_TIMESTAMP",
  },
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: vi.fn(() => ({ add: mockAdd })),
  },
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    info: mockInfo,
    error: mockError,
  },
}));

import { trackInviteEvent, type InviteEvent } from "../inviteAnalyticsService";

const inviteEvent: InviteEvent = {
  event: "invite_accepted",
  projectId: "project-1",
  inviteId: "invite-1",
  role: "builder",
  source: "email",
  timestamp: new Date("2026-08-25T12:00:00Z"),
  inviterId: "builder-1",
  inviteeId: "builder-2",
};

describe("inviteAnalyticsService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAdd.mockResolvedValue({ id: "invite-event-1" });
  });

  it("logs and persists the event identity without retaining a client timestamp", async () => {
    await expect(trackInviteEvent(inviteEvent)).resolves.toBeUndefined();

    expect(mockInfo).toHaveBeenCalledWith("[invite_analytics] invite_accepted", {
      projectId: "project-1",
      inviteId: "invite-1",
      role: "builder",
      source: "email",
    });
    expect(mockAdd).toHaveBeenCalledWith({
      ...inviteEvent,
      timestamp: "SERVER_TIMESTAMP",
      createdAt: "SERVER_TIMESTAMP",
    });
  });

  it("supports link invites without optional identities", async () => {
    const event: InviteEvent = {
      event: "invite_sent",
      projectId: "project-2",
      inviteId: "invite-2",
      role: "co_owner",
      source: "link",
      timestamp: new Date("2026-08-25T13:00:00Z"),
    };

    await trackInviteEvent(event);

    expect(mockInfo).toHaveBeenCalledWith("[invite_analytics] invite_sent", {
      projectId: "project-2",
      inviteId: "invite-2",
      role: "co_owner",
      source: "link",
    });
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: "project-2",
        source: "link",
        timestamp: "SERVER_TIMESTAMP",
        createdAt: "SERVER_TIMESTAMP",
      }),
    );
  });

  it("does not block invite operations when analytics persistence fails", async () => {
    mockAdd.mockRejectedValueOnce(new Error("analytics unavailable"));

    await expect(trackInviteEvent(inviteEvent)).resolves.toBeUndefined();
    expect(mockError).toHaveBeenCalledWith(
      "[invite_analytics] Failed to persist event",
      expect.objectContaining({ message: "analytics unavailable" }),
    );
  });
});
