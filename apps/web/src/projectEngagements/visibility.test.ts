import { describe, expect, it, vi } from "vitest";

import { projectVisibilityChanged } from "./visibility";

import { askFingerprint } from "@/projectAsks/core";
import { installAdminNetworkFixture } from "@/test/adminNetworkFixture";

const NOW = "2026-11-24T15:00:00.000Z";
const reference = { ownerId: "maya", projectId: "mural" };

function setup(privacy: string) {
  vi.stubEnv("PUBLIC_PROFILES_OPEN", "true");
  const fixture = installAdminNetworkFixture("maya", "maya@example.com");
  fixture.seed("builders/maya", {
    status: "active",
    handle: "maya",
    privacy: "public",
  });
  fixture.seed("builders/maya/projects/mural", { title: "Mural", privacy });
  const content = {
    kind: "need",
    title: "Hands",
    text: "Priming.",
    reach: null,
    expiresOn: "2026-12-20",
  };
  fixture.seed("projectAskPublications/ask", {
    id: "ask",
    ownerId: "maya",
    revision: 2,
    createdAt: NOW,
    updatedAt: NOW,
    project: reference,
    ...content,
    publication: "published",
    lifecycle: "open",
    resolution: null,
    sourceFingerprint: askFingerprint(content),
    approvedAt: NOW,
  });
  for (const [id, partyKind, partyId] of [
    ["one", "organization", "organization:hub"],
    ["two", "organization", "organization:hub"],
    ["three", "builder", "dan"],
  ] as const) {
    fixture.seed(`projectEngagements/${id}`, {
      id,
      partyKind,
      partyId,
      ownerId: "maya",
      projectId: "mural",
      role: "host",
      brief: null,
      state: "active",
      proposal: { side: "project", actorId: "maya", message: "", at: NOW },
      decision: null,
      delivery: null,
      updates: [],
      credit: { project: true, party: true },
      revision: 2,
      createdAt: NOW,
      updatedAt: NOW,
      confirmedAt: NOW,
      acceptedAt: null,
    });
  }
  return fixture;
}

describe("after a Project's visibility changes", () => {
  it("withdraws its published asks and refreshes each Organization once when its page is no longer public", async () => {
    const fixture = setup("private");
    const invalidate = vi.fn();
    await projectVisibilityChanged(reference, { invalidate });
    expect(fixture.values.get("projectAskPublications/ask")).toMatchObject({
      publication: "withdrawn",
      revision: 3,
    });
    expect(invalidate.mock.calls).toEqual([["organization:hub"]]);
  });

  it("leaves the asks of a Project that is still public, and still refreshes the Organization", async () => {
    const fixture = setup("public");
    const invalidate = vi.fn();
    await projectVisibilityChanged(reference, { invalidate });
    expect(fixture.values.get("projectAskPublications/ask")).toMatchObject({
      publication: "published",
    });
    expect(invalidate).toHaveBeenCalledWith("organization:hub");
  });
});
