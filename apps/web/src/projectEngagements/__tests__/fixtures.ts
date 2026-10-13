import type { ProjectEngagement } from "../contracts";

export const ENGAGEMENT_NOW = "2026-10-07T15:00:00.000Z";

export function engagementFixture(
  overrides: Partial<ProjectEngagement> = {},
): ProjectEngagement {
  return {
    id: "engagement-1",
    revision: 1,
    createdAt: ENGAGEMENT_NOW,
    updatedAt: ENGAGEMENT_NOW,
    organizationId: "organization:hub",
    organizationName: "The Hub",
    ownerId: "maker",
    projectId: "p1",
    projectTitle: "Room booking",
    role: "requester",
    brief: {
      offeringId: "brief",
      title: "Booking page",
      description: "A page where neighbors book the community room.",
      deadline: "2026-12-01T00:00:00.000Z",
    },
    state: "proposed",
    proposal: {
      side: "builder",
      actorId: "maker",
      message: "First version in two Tuesdays.",
      at: ENGAGEMENT_NOW,
    },
    decision: null,
    delivery: null,
    updates: [],
    credit: { builder: true, organization: false },
    confirmedAt: null,
    acceptedAt: null,
    ...overrides,
  };
}
