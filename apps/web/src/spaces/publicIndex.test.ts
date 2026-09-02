import { describe, expect, it } from "vitest";

import { getPublicSpaceBySlug, getPublicSpacesIndex } from "./publicIndex";

describe("public Spaces index", () => {
  it("publishes 469 Franklin as the planned flagship without implying delivery", () => {
    expect(getPublicSpacesIndex()).toEqual([
      expect.objectContaining({
        slug: "469-franklin",
        displayName: "Buffalo Projects at 469 Franklin",
        status: "planned",
        statusLabel: "Planned first Space",
        flagship: true,
        currentSessions: [],
      }),
    ]);

    const space = getPublicSpaceBySlug("469-franklin");
    expect(space?.place).toMatchObject({
      id: expect.stringMatching(/^place:/),
      label: "469 Franklin Street",
    });
    expect(space?.operator).toMatchObject({
      organization: {
        id: expect.stringMatching(/^organization:/),
        name: "469 Franklin Makerspace",
      },
      owns: ["property access", "building rules", "operator-owned equipment"],
    });
    expect(space?.buffaloProjects).toMatchObject({
      owns: [
        "Buffalo Projects technology",
        "working-room format",
        "facilitation",
        "follow-through",
      ],
      doesNotOwn: [
        "the property",
        "independently hosted events",
        "event registration or attendance decisions",
      ],
    });
    expect(space?.technology.capabilities.map(({ id }) => id)).toEqual([
      "project-context",
      "local-intelligence",
      "work-preparation",
      "session-continuity",
    ]);
    expect(space?.activationRequirements).toContain(
      "At least one confirmed Session",
    );
    expect(space?.sources).toEqual([
      expect.objectContaining({
        ownerName: "Buffalo Projects",
        href: "/open-cohort",
        observedAt: expect.any(String),
      }),
    ]);
  });

  it("returns null for a Space that is not published", () => {
    expect(getPublicSpaceBySlug("not-a-space")).toBeNull();
  });
});
