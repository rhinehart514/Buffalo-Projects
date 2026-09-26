import { describe, expect, it } from "vitest";

import {
  askCommandSchema,
  askRecordSchema,
  responseCommandSchema,
} from "./contracts";
import { askIsOpen, askJsonFeed, publicAsk, validateAskExpiry } from "./core";

const now = new Date("2026-10-14T02:00:00Z");
const ask = askRecordSchema.parse({
  id: "fixture",
  ownerId: "private-owner-id",
  revision: 3,
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
  project: { ownerId: "private-owner-id", projectId: "private-project-id" },
  title: "Fixture prototype",
  text: "Looking for a prototype reviewer.",
  kind: "need",
  expiresOn: "2026-10-13",
  publication: "published",
  lifecycle: "open",
  resolution: null,
  sourceFingerprint: "private-fingerprint",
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
  it("does not syndicate resolved asks and preserves continuation", () => {
    const projected = publicAsk({ ...ask, lifecycle: "resolved" }, now);
    expect(askJsonFeed(projected ? [projected] : [], "next").items).toEqual([]);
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
  });
});
