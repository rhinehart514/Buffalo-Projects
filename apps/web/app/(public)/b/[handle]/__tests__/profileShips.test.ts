import { describe, expect, it, vi } from "vitest";

import {
  resolvePublicBuilderRecord,
  type PublicBuilderReadDependencies,
} from "@/composition/publicBuilderReads";
import type { Ship } from "@/shipped/shipLog";
import type { BuilderReadModel } from "@/types/domain";

const at = new Date("2026-10-07T12:00:00Z");
const owner: BuilderReadModel = {
  uid: "owner",
  handle: "avery",
  name: "Avery",
  email: "avery@example.test",
  track: "builder",
  role: "builder",
  mode: "solo",
  tags: [],
  privacy: "public",
  createdAt: at,
  lastActiveAt: at,
};

const ship: Ship = {
  id: "ship-1",
  what: "a class review site",
  ask: "the signup flow",
  name: "Avery",
  link: "https://example.com/",
  author: { handle: "avery", name: "Avery" },
  week: "2026-10-20",
  createdAt: "2026-10-16T20:00:00.000Z",
  feedback: [
    {
      id: "f1",
      shipId: "ship-1",
      text: "loved it",
      name: "Priya",
      createdAt: "2026-10-16T21:00:00.000Z",
    },
  ],
};

function deps(
  getShips: PublicBuilderReadDependencies["getShips"],
  builder: BuilderReadModel = owner,
): PublicBuilderReadDependencies {
  return {
    getBuilder: vi.fn(async () => builder),
    getProjects: vi.fn(async () => []),
    getProject: vi.fn(async () => null),
    getVouches: vi.fn(async () => []),
    getPublicWork: vi.fn(async () => []),
    getProjectWork: vi.fn(async () => []),
    getOwnerCredits: vi.fn(async () => []),
    getOrganizationCredits: vi.fn(async () => []),
    shareRoom: vi.fn(async () => false),
    getShownSkills: vi.fn(async () => []),
    getShips,
  };
}

async function ships(dependencies: PublicBuilderReadDependencies) {
  const result = await resolvePublicBuilderRecord(
    { handle: "avery", siteUrl: "https://buffalo.test", mode: "full" },
    dependencies,
  );
  if (result.status !== "found" || !("projects" in result.value)) {
    throw new Error("Expected full public projection");
  }
  return result.value.ships;
}

describe("public profile ships", () => {
  it("shows the person's ships without reply text or names", async () => {
    const getShips = vi.fn(async () => [ship]);
    expect(await ships(deps(getShips))).toEqual([
      {
        id: "ship-1",
        what: "a class review site",
        ask: "the signup flow",
        link: "https://example.com/",
        week: "2026-10-20",
        feedbackCount: 1,
      },
    ]);
    expect(getShips).toHaveBeenCalledWith("owner");
  });

  it("never shows ships on a profile opened through a share link", async () => {
    const getShips = vi.fn(async () => [ship]);
    const linked = { ...owner, privacy: "link" as const, shareToken: "t0k" };
    const result = await resolvePublicBuilderRecord(
      {
        handle: "avery",
        token: "t0k",
        siteUrl: "https://buffalo.test",
        mode: "full",
      },
      deps(getShips, linked),
    );
    expect(result.status).toBe("found");
    if (result.status === "found" && "projects" in result.value) {
      expect(result.value.ships).toEqual([]);
    }
    expect(getShips).not.toHaveBeenCalled();
  });

  it("finds nothing for a private profile", async () => {
    const getShips = vi.fn(async () => [ship]);
    const result = await resolvePublicBuilderRecord(
      { handle: "avery", siteUrl: "https://buffalo.test", mode: "full" },
      deps(getShips, { ...owner, privacy: "private" }),
    );
    expect(result.status).toBe("not-found");
    expect(getShips).not.toHaveBeenCalled();
  });

  it("keeps the profile when the ship log is down", async () => {
    const getShips = vi.fn(async () => {
      throw new Error("Firestore unavailable");
    });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await ships(deps(getShips))).toEqual([]);
    spy.mockRestore();
  });
});
