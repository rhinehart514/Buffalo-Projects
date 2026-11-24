import { describe, expect, it } from "vitest";

import {
  askCommandSchema,
  askRecordSchema,
  responseCommandSchema,
} from "./contracts";
import {
  askFingerprint,
  askIsOpen,
  askJsonFeed,
  askStatusFilter,
  publicAsk,
  validateAskExpiry,
} from "./core";
import { askIsLive, projectIsOpen } from "./lifecycle";

const now = new Date("2026-10-14T02:00:00Z");
const words = {
  kind: "need" as const,
  title: "Fixture prototype",
  text: "Looking for a prototype reviewer.",
  reach: "Someone who has shipped hardware",
  expiresOn: "2026-10-13",
};
const ask = askRecordSchema.parse({
  id: "fixture",
  ownerId: "private-owner-id",
  revision: 3,
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
  project: { ownerId: "private-owner-id", projectId: "private-project-id" },
  ...words,
  publication: "published",
  lifecycle: "open",
  resolution: null,
  sourceFingerprint: askFingerprint(words),
  approvedAt: now.toISOString(),
});

describe("public asks and partner distribution", () => {
  it("keeps Buffalo's current-day ask open after UTC midnight", () => {
    expect(askIsOpen(ask, now)).toBe(true);
    expect(askIsOpen(ask, new Date("2026-10-14T16:00:00Z"))).toBe(false);
    expect(publicAsk(ask, new Date("2026-10-14T16:00:00Z"))?.status).toBe(
      "expired",
    );
  });
  it("separates draft, resolved and withdrawn publication", () => {
    expect(publicAsk({ ...ask, publication: "draft" }, now)).toBeNull();
    expect(publicAsk({ ...ask, publication: "withdrawn" }, now)).toBeNull();
    expect(askIsOpen({ ...ask, lifecycle: "resolved" }, now)).toBe(false);
    expect(
      publicAsk(
        { ...ask, lifecycle: "resolved", resolution: "Found help" },
        now,
      )?.resolution,
    ).toBe("Found help");
  });
  it("enforces short-lived requests rather than stale permanent asks", () => {
    expect(() => validateAskExpiry("2026-10-13", now)).not.toThrow();
    expect(() => validateAskExpiry("2026-10-12", now)).toThrow();
    expect(() => validateAskExpiry("2027-10-13", now)).toThrow();
  });
  it("shows only the words the owner approved", () => {
    expect(publicAsk(ask, now)?.reach).toBe("Someone who has shipped hardware");
    // Words changed after approval, with no new approval, are not shown.
    expect(
      publicAsk({ ...ask, text: "Something else entirely." }, now),
    ).toBeNull();
    expect(publicAsk({ ...ask, expiresOn: "2026-12-01" }, now)).toBeNull();
    expect(askIsOpen({ ...ask, reach: null }, now)).toBe(false);
  });
  it("derives a Project's openness from its approved, open asks and stores nothing", () => {
    const draft = { ...ask, id: "draft", publication: "draft" as const };
    const resolved = { ...ask, id: "done", lifecycle: "resolved" as const };
    expect(projectIsOpen([], now)).toBe(false);
    expect(projectIsOpen([draft, resolved], now)).toBe(false);
    expect(projectIsOpen([draft, resolved, ask], now)).toBe(true);
    expect(projectIsOpen([ask], new Date("2026-10-14T16:00:00Z"))).toBe(false);
  });
  it("counts drafts and published asks toward the cap until they end", () => {
    const today = new Date("2026-10-13T16:00:00Z");
    expect(askIsLive({ ...ask, publication: "draft" }, today)).toBe(true);
    expect(askIsLive({ ...ask, publication: "withdrawn" }, today)).toBe(false);
    expect(askIsLive({ ...ask, lifecycle: "resolved" }, today)).toBe(false);
    expect(askIsLive(ask, new Date("2026-10-14T16:00:00Z"))).toBe(false);
  });
  it("reads the status filter of a public list", () => {
    expect(askStatusFilter(null)).toBe("open");
    expect(askStatusFilter("all")).toBe("all");
    expect(askStatusFilter("resolved")).toBeNull();
  });
  it("never distributes owner IDs, grant information or private responses", () => {
    const projected = publicAsk(ask, now);
    expect(projected).not.toBeNull();
    const feed = askJsonFeed(projected ? [projected] : [], null);
    expect(feed.items[0]?.id).toBe("https://buffaloprojects.com/asks/fixture");
    expect(feed.items[0]?._buffalo.revision).toBe(3);
    expect(JSON.stringify(feed)).not.toContain("private-owner-id");
    expect(JSON.stringify(feed)).not.toContain("private-fingerprint");
    expect(feed._buffalo.reconciliation).toContain("cannot retract");
  });
  it("says how an ended ask ended, with the owner's resolution and no way to respond", () => {
    const projected = publicAsk(
      { ...ask, lifecycle: "resolved", resolution: "Found a reviewer" },
      now,
    );
    expect(projected).toMatchObject({
      status: "resolved",
      resolution: "Found a reviewer",
      responseUrl: null,
    });
    const feed = askJsonFeed(projected ? [projected] : [], "next");
    expect(feed.items[0]?._buffalo).toMatchObject({
      status: "resolved",
      resolution: "Found a reviewer",
      canonicalId: "fixture",
    });
    expect(feed._buffalo.nextCursor).toBe("next");
    expect(askJsonFeed([], "next")._buffalo.nextCursor).toBe("next");
  });
  it("requires explicit sharing and rejects caller-selected recipient identities", () => {
    expect(
      responseCommandSchema.safeParse({
        action: "respond",
        askId: "fixture",
        expectedRevision: 0,
        senderName: "Person",
        message: "I can help",
      }).success,
    ).toBe(false);
    expect(
      responseCommandSchema.safeParse({
        action: "respond",
        askId: "fixture",
        expectedRevision: 0,
        senderName: "Person",
        message: "I can help",
        shareWithProjectOwner: true,
        recipientId: "someone-else",
      }).success,
    ).toBe(false);
    expect(
      askCommandSchema.safeParse({
        action: "publish",
        id: "fixture",
        expectedRevision: 1,
      }).success,
    ).toBe(false);
    expect(
      askCommandSchema.safeParse({
        action: "save",
        id: "fixture",
        expectedRevision: 0,
        projectId: ask.project.projectId,
        ...words,
        title: "",
      }).success,
    ).toBe(false);
  });
});
