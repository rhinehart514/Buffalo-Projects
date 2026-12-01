// Test records for the waiting and removal models. Test-only.

import type { ProjectAsk } from "@/projectAsks/contracts";
import type { EngagementView } from "@/projectEngagements/contracts";

const AT = "2026-11-24T15:00:00.000Z";

export function askOf(over: Partial<ProjectAsk> = {}): ProjectAsk {
  return {
    id: "a1",
    ownerId: "dev",
    revision: 1,
    createdAt: AT,
    updatedAt: AT,
    project: { ownerId: "dev", projectId: "puck" },
    kind: "need",
    title: "A tester",
    text: "Someone to try it.",
    reach: null,
    expiresOn: "2026-12-30",
    publication: "draft",
    lifecycle: "open",
    resolution: null,
    sourceFingerprint: "f",
    approvedAt: null,
    ...over,
  };
}

export function viewOf(over: Partial<EngagementView> = {}): EngagementView {
  return {
    id: "e1",
    revision: 1,
    createdAt: AT,
    updatedAt: AT,
    partyKind: "builder",
    partyId: "maya",
    ownerId: "dev",
    projectId: "puck",
    projectTitle: "PuckTracker",
    role: "user",
    brief: null,
    state: "proposed",
    proposal: { side: "party", actorId: "maya", message: "", at: AT },
    decision: null,
    delivery: null,
    updates: [],
    credit: { project: false, party: true },
    confirmedAt: null,
    acceptedAt: null,
    viewer: "project",
    counterpart: { name: "Maya Chen", path: "/b/maya-chen" },
    projectPath: null,
    ...over,
  };
}
