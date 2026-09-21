import { describe, expect, it } from "vitest";

import { responseRecordSchema } from "./contracts";
import { responseForParticipant } from "./responseProjection";

const response = responseRecordSchema.parse({
  id: "fixture",
  ownerId: "sender-private-identity",
  recipientId: "recipient-private-identity",
  revision: 1,
  askId: "ask",
  askRevision: 2,
  senderName: "Chosen display name",
  message: "Useful help",
  recipientReply: null,
  status: "sent",
  createdAt: "2026-10-13T12:00:00.000Z",
  updatedAt: "2026-10-13T12:00:00.000Z",
});

describe("private response projection", () => {
  it("returns the chosen message and revision without internal account identities", () => {
    const view = responseForParticipant(response);
    expect(view).toMatchObject({
      message: "Useful help",
      senderName: "Chosen display name",
      revision: 1,
    });
    expect(JSON.stringify(view)).not.toContain("private-identity");
    expect(Object.keys(view)).not.toContain("ownerId");
    expect(Object.keys(view)).not.toContain("recipientId");
  });
});
