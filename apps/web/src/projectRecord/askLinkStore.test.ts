import { ASK_REPLY_JOB } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { askReplyEvent } from "./askLinkStore";
import { assignLoop, claimLoop, planEvent } from "./core";

const now = new Date("2026-12-07T12:00:00.000Z");

describe("a reply to a published ask", () => {
  it("becomes a question only a person takes, handed to no agent, carrying none of the stranger's words", () => {
    const filed = askReplyEvent(
      { id: "resp1", createdAt: "2026-12-07T11:00:00.000Z" },
      "Need a kiln electrician",
      { ownerId: "ana", projectId: "kiln" },
    );
    const plan = planEvent({
      projectId: "p1",
      actor: { kind: "system", job: ASK_REPLY_JOB },
      event: filed,
      now,
      sources: new Map(),
      resolvable: null,
    });
    expect(plan.opens).toMatchObject({ kind: "question", needs: "person" });
    // Nobody is handed it, so no inbox entry is written for any agent.
    expect(plan.opens?.assignee ?? null).toBeNull();
    const agent = {
      kind: "agent" as const,
      keyId: "k1",
      holderId: "ana",
      label: "claude",
    };
    expect(() => claimLoop(plan.opens!, agent, now, 30)).toThrow(
      "Only a person can take this loop",
    );
    expect(() =>
      assignLoop(plan.opens!, { holderId: "ana", label: "claude" }),
    ).toThrow();
    expect(filed.title).toBe(
      "Someone answered your ask: Need a kiln electrician",
    );
    expect(filed.body).toContain("/app/kiln");
  });
});
