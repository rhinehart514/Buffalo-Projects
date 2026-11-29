import { describe, expect, it } from "vitest";

import type { PublicEngagementCredit } from "./contracts";
import { engagementStatements } from "./statements";

const credit: PublicEngagementCredit = {
  id: "e1",
  role: "contributor",
  label: "Made with",
  partyLabel: "Helped make",
  builderName: "Maya Chen",
  party: { kind: "builder", id: "dan", name: "Dan Reyes", path: "/b/dan" },
  projectTitle: "Mural wall",
  projectPath: "/b/maya/mural-wall",
  creditedAt: "2026-11-20T15:00:00.000Z",
};

describe("engagement statements", () => {
  it("says a project's credit as the Project's builder would, with the party standing behind it", () => {
    expect(engagementStatements([credit], "project")).toEqual([
      expect.objectContaining({
        about: "Mural wall",
        says: "Made with Dan Reyes.",
        kind: "tie",
        source: "credit",
        standsBehind: "Dan Reyes",
        saidAt: Date.parse("2026-11-20T15:00:00.000Z"),
        holds: true,
      }),
    ]);
  });

  it("says it as the party would on their own Record, with the Project's builder behind it", () => {
    expect(engagementStatements([credit], "party")).toEqual([
      expect.objectContaining({
        says: "Helped make Mural wall.",
        standsBehind: "Maya Chen",
      }),
    ]);
    const unnamed = { ...credit };
    delete unnamed.builderName;
    expect(engagementStatements([unnamed], "party")[0]?.standsBehind).toBe(
      "The project’s builder",
    );
  });
});
