import { describe, expect, it } from "vitest";

import {
  needsYouFrom,
  waitingAction,
  type IncomingResponse,
} from "./waitingModel";
import { askOf, viewOf } from "./waitingFixtures";

const NOW = new Date("2026-11-30T15:00:00.000Z");
const AT = "2026-11-24T15:00:00.000Z";

function response(over: Partial<IncomingResponse> = {}): IncomingResponse {
  return {
    id: "r1",
    projectId: "puck",
    responderName: "Dan Reyes",
    subject: "A second pair of hands",
    updatedAt: AT,
    status: "sent",
    ...over,
  };
}

describe("needs you", () => {
  it("counts every reply owed, credit to confirm and draft to approve", () => {
    const waiting = needsYouFrom({
      responses: [
        response(),
        response({ id: "r2", status: "replied" }),
        response({ id: "r3", status: "closed" }),
      ],
      asks: [
        askOf(),
        askOf({ id: "a2", publication: "published", approvedAt: AT }),
        askOf({ id: "a3", expiresOn: "2026-11-01" }),
      ],
      engagements: [
        viewOf(),
        // The owner proposed it: it waits on the other side, not on them.
        viewOf({
          id: "e2",
          proposal: { side: "project", actorId: "dev", message: "", at: AT },
        }),
        viewOf({ id: "e3", state: "active" }),
        // Someone else's project names the owner: theirs to confirm.
        viewOf({
          id: "e4",
          viewer: "party",
          projectId: "mural",
          projectTitle: "Mural wall",
          proposal: { side: "project", actorId: "maya", message: "", at: AT },
        }),
      ],
      now: NOW,
    });
    expect(waiting.map((item) => `${item.kind}:${item.id}`).sort()).toEqual([
      "ask:a1",
      "credit:e1",
      "credit:e4",
      "reply:r1",
    ]);
  });

  it("names the next action for each, by first name", () => {
    const [reply, credit, party, ask] = needsYouFrom({
      responses: [response({ updatedAt: "2026-11-29T00:00:00.000Z" })],
      engagements: [
        viewOf({ updatedAt: "2026-11-28T00:00:00.000Z" }),
        viewOf({
          id: "e4",
          viewer: "party",
          projectTitle: "Mural wall",
          updatedAt: "2026-11-27T00:00:00.000Z",
          proposal: { side: "project", actorId: "maya", message: "", at: AT },
        }),
      ],
      asks: [askOf()],
      now: NOW,
    });
    expect(
      [reply, credit, party, ask].map((item) => item && waitingAction(item)),
    ).toEqual([
      "Reply to Dan",
      "Confirm Maya",
      "Confirm your credit on Mural wall",
      "Approve your ask",
    ]);
  });
});
