import { describe, expect, it } from "vitest";

import type { EngagementView } from "../contracts";

import {
  creditWords,
  engagementHeadline,
  engagementState,
} from "./engagementWords";

const NOW = "2026-11-24T15:00:00.000Z";

function view(overrides: Partial<EngagementView> = {}): EngagementView {
  return {
    id: "e1",
    revision: 2,
    createdAt: NOW,
    updatedAt: NOW,
    partyKind: "builder",
    partyId: "dan",
    ownerId: "maya",
    projectId: "mural",
    projectTitle: "Mural wall",
    role: "contributor",
    brief: null,
    state: "active",
    proposal: { side: "project", actorId: "maya", message: "", at: NOW },
    decision: null,
    delivery: null,
    updates: [],
    credit: { project: true, party: true },
    confirmedAt: NOW,
    acceptedAt: null,
    viewer: "project",
    counterpart: { name: "Dan Reyes", path: "/b/dan" },
    projectPath: "/b/maya/mural-wall",
    ...overrides,
  };
}

describe("engagement words", () => {
  it("phrases a line from the reader's own side", () => {
    expect(engagementHeadline(view())).toEqual({
      part: "Made with",
      subject: "Dan Reyes",
    });
    expect(engagementHeadline(view({ viewer: "party" }))).toEqual({
      part: "Helped make",
      subject: "Mural wall",
    });
  });

  it("says who a proposal waits on", () => {
    const proposed = view({ state: "proposed" });
    expect(engagementState(proposed)).toEqual({
      word: "Waiting for Dan Reyes",
      tone: "waiting",
    });
    expect(engagementState({ ...proposed, viewer: "party" })).toEqual({
      word: "Asks you to confirm",
      tone: "yours",
    });
  });

  it("puts delivered work on the party's desk, and accepted work as done", () => {
    const delivered = view({ state: "delivered", role: "requester" });
    expect(engagementState(delivered).tone).toBe("waiting");
    expect(engagementState({ ...delivered, viewer: "party" })).toEqual({
      word: "Delivered, your call",
      tone: "yours",
    });
    expect(engagementState(view({ state: "accepted" })).word).toBe("Accepted");
  });

  it("says whether the public line shows and whose word it waits on", () => {
    expect(creditWords(view())).toBe("Shown on both pages");
    expect(creditWords(view({ credit: { project: true, party: false } }))).toBe(
      "You show it; it appears once Dan Reyes does too",
    );
    expect(creditWords(view({ credit: { project: false, party: true } }))).toBe(
      "You have taken it back; it shows nowhere",
    );
    // Nothing to say until the relationship is agreed.
    expect(creditWords(view({ state: "proposed" }))).toBeNull();
    expect(
      creditWords(view({ role: "requester", state: "delivered" })),
    ).toBeNull();
  });
});
