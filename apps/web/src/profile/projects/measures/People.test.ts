import { describe, expect, it } from "vitest";

import { openSchema } from "./People";

describe("the People board's read", () => {
  // 12/17: a handoff to someone outside reads by name and handle only, never
  // the stored link hash; parsing it as stored dropped the whole project.
  it("reads a project holding a handoff to someone outside", () => {
    const parsed = openSchema.safeParse({
      handoffs: [
        {
          id: "h1",
          projectId: "p1",
          projectName: "Rink",
          ask: "Proofread the FAQ",
          state: "submitted",
          from: { kind: "person", id: "ana" },
          to: { kind: "outside", name: "Jordan", handle: null },
          updatedAt: "2026-12-17T12:00:00.000Z",
        },
      ],
      people: {},
    });
    expect(parsed.success).toBe(true);
  });
});
